import { z } from "zod";

// Extração de cardápio a partir de PDF (digital limpo OU foto/escaneamento de
// cardápio impresso) via API da Anthropic — usado só quando o dono/agência
// importa um cardápio novo, não em nenhum caminho que o cliente final passa.
// Diferente de src/lib/translate.ts (que pede "responda só com JSON puro" e
// salva o JSON de um texto solto com regex), aqui a resposta vem via
// tool-use: a IA é forçada a chamar uma ferramenta com um input_schema no
// formato exato que precisamos, sem risco de vir markdown/texto solto em
// volta — importante porque um cardápio grande gera uma resposta grande, e
// "achar o JSON no meio do texto" fica mais frágil quanto maior a resposta.

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-sonnet-5";

export const ExtractedItemSchema = z.object({
  name: z.string().min(1),
  description: z.string().nullable(),
  // Preço já normalizado pela IA (euros, ponto decimal, sem símbolo) — null
  // quando o preço não está legível/claro no PDF, nunca um chute. Teto de
  // 2000 pra pegar erro de leitura óbvio (ex.: "1250" lido de "12,50").
  price: z.number().positive().max(2000).nullable(),
});

export const ExtractedCategorySchema = z.object({
  name: z.string().min(1),
  items: z.array(ExtractedItemSchema),
});

export const ExtractedMenuSchema = z.array(ExtractedCategorySchema);
export type ExtractedItem = z.infer<typeof ExtractedItemSchema>;
export type ExtractedCategory = z.infer<typeof ExtractedCategorySchema>;

const ToolInputSchema = z.object({ categories: ExtractedMenuSchema });

const RETURN_MENU_TOOL = {
  name: "return_menu",
  description: "Devolve o cardápio inteiro extraído do PDF, organizado em categorias e pratos.",
  input_schema: {
    type: "object",
    properties: {
      categories: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Nome da categoria/seção do cardápio (ex: Entradas, Pratos principais, Bebidas).",
            },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string", description: "Nome do prato/bebida." },
                  description: {
                    type: ["string", "null"],
                    description: "Descrição do prato, se houver no PDF — null se não houver nenhuma.",
                  },
                  price: {
                    type: ["number", "null"],
                    description:
                      "Preço em euros, só o número (ex: 12.5), ponto como separador decimal, sem símbolo de moeda — null se o preço não estiver legível ou claro.",
                  },
                },
                required: ["name", "description", "price"],
              },
            },
          },
          required: ["name", "items"],
        },
      },
    },
    required: ["categories"],
  },
} as const;

const PROMPT =
  "Esse PDF é o cardápio de um restaurante — pode ser um PDF digital limpo ou a foto/escaneamento de um " +
  "cardápio impresso, com layout menos perfeito. Leia tudo (todas as páginas) e extraia cada categoria/seção " +
  "e, dentro dela, cada prato ou bebida com nome, descrição (se houver) e preço em euros. Preste atenção em " +
  "colunas e cardápios de várias páginas. Se o preço aparecer com vírgula, símbolo de moeda etc., converta " +
  "sempre pra um número com ponto decimal. Se não conseguir ler um preço com confiança, use null em vez de " +
  "chutar. Chame a ferramenta return_menu com o resultado.";

export async function extractMenuFromPdf(pdfBase64: string): Promise<ExtractedCategory[]> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Importação de cardápio por IA não está configurada (falta ANTHROPIC_API_KEY no servidor) — peça pra agência configurar."
    );
  }

  const res = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 8192,
      tools: [RETURN_MENU_TOOL],
      tool_choice: { type: "tool", name: "return_menu" },
      messages: [
        {
          role: "user",
          content: [
            { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdfBase64 } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Falha ao chamar a API de extração (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = await res.json();

  if (data.stop_reason === "max_tokens") {
    throw new Error("O cardápio é grande demais pra extrair de uma vez — tente dividir o PDF em partes menores.");
  }

  const content = data.content as { type: string; input?: unknown }[] | undefined;
  const toolUse = content?.find((block) => block.type === "tool_use");
  if (!toolUse) {
    throw new Error("A IA não devolveu o cardápio no formato esperado — tente novamente.");
  }

  const parsed = ToolInputSchema.safeParse(toolUse.input);
  if (!parsed.success) {
    throw new Error("A extração veio num formato inesperado — tente novamente ou com outro PDF.");
  }

  return parsed.data.categories;
}
