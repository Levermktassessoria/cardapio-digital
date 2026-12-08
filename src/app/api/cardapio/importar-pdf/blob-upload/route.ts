import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { authOptions } from "@/lib/auth";

// Gera o token de upload client-side pro PDF do cardápio ir direto pro
// Vercel Blob, sem passar pelo corpo da nossa função — o limite padrão de
// ~4,5MB por requisição da Vercel é fácil de estourar com um cardápio
// fotografado/escaneado de várias páginas, que é exatamente o caso difícil
// que essa funcionalidade precisa aguentar. Mesmo padrão de autenticação de
// src/app/api/upload/route.ts (getServerSession manual, não
// requireRestaurantSession, que não serve pra uma API route).
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }
  if (!session.user.restaurantId) {
    return NextResponse.json({ error: "Sem restaurante associado" }, { status: 403 });
  }

  const body = (await req.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: ["application/pdf"],
        // O Blob em si aguenta arquivos bem maiores — esse teto é só pra
        // evitar um upload absurdo. O limite de verdade (o que a API da
        // Anthropic aceita embutido numa mensagem) é checado depois, na
        // rota de extração — ver src/lib/menu-import-constants.ts.
        maximumSizeInBytes: 100 * 1024 * 1024,
        addRandomSuffix: true,
      }),
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Falha ao gerar token de upload" },
      { status: 400 }
    );
  }
}
