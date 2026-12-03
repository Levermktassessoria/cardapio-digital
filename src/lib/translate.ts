// Chamada única à API da Anthropic pra traduzir um lote de textos do
// cardápio — usada só quando o dono "adquire" ou "atualiza" um idioma,
// nunca quando um cliente acessa o cardápio (zero custo por visita).

const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

export async function translateBatch(
  texts: { key: string; text: string }[],
  targetLanguageLabel: string
): Promise<Record<string, string>> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Tradução automática não está configurada (falta ANTHROPIC_API_KEY no servidor) — peça pra agência configurar."
    );
  }
  if (texts.length === 0) return {};

  const prompt = `Traduza cada texto de cardápio de restaurante do português pro ${targetLanguageLabel}. Responda só com um objeto JSON puro (sem markdown, sem comentário, sem texto antes ou depois) mapeando cada "key" pro texto traduzido correspondente. Mantenha nomes de pratos naturais no idioma de destino. Textos a traduzir:\n${JSON.stringify(
    texts
  )}`;

  const res = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 4096,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Falha ao chamar a API de tradução (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  const content: string = data.content?.[0]?.text ?? "{}";
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  try {
    return JSON.parse(jsonMatch ? jsonMatch[0] : content);
  } catch {
    throw new Error("A resposta da IA não veio em JSON válido — tente novamente.");
  }
}
