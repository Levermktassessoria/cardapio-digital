import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { del } from "@vercel/blob";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { extractMenuFromPdf } from "@/lib/menu-import";
import { MAX_PDF_BYTES_FOR_EXTRACTION, MAX_PDF_MB_FOR_EXTRACTION } from "@/lib/menu-import-constants";
import { checkAiUsageLimit, recordAiUsage } from "@/lib/ai-usage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const bodySchema = z.object({ url: z.string().url() });

// Recebe a URL de um PDF já no Vercel Blob (subido direto do navegador, ver
// blob-upload/route.ts), manda pra extração via IA, e SEMPRE apaga o blob
// antes de responder — o PDF não precisa ficar guardado depois da extração,
// existiu só o tempo da chamada.
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }
  if (!session.user.restaurantId) {
    return NextResponse.json({ error: "Sem restaurante associado" }, { status: 403 });
  }

  const usage = await checkAiUsageLimit(session.user.restaurantId, "PDF_IMPORT");
  if (!usage.ok) {
    return NextResponse.json({ error: usage.error }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "URL do PDF inválida" }, { status: 400 });
  }
  const { url } = parsed.data;

  try {
    const pdfRes = await fetch(url);
    if (!pdfRes.ok) {
      return NextResponse.json({ error: "Não consegui buscar o PDF enviado" }, { status: 400 });
    }
    const buffer = Buffer.from(await pdfRes.arrayBuffer());
    if (buffer.length > MAX_PDF_BYTES_FOR_EXTRACTION) {
      const sizeMb = (buffer.length / (1024 * 1024)).toFixed(1);
      return NextResponse.json(
        {
          error: `Esse PDF tem ${sizeMb}MB — o máximo pra extrair de uma vez é ${MAX_PDF_MB_FOR_EXTRACTION}MB. Tente comprimir o PDF (reduzir a qualidade das fotos/scans) ou dividir em partes menores e importar separadamente.`,
        },
        { status: 413 }
      );
    }
    const categories = await extractMenuFromPdf(buffer.toString("base64"));
    await recordAiUsage(session.user.restaurantId, "PDF_IMPORT");
    return NextResponse.json({ categories });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Falha ao extrair o cardápio do PDF" },
      { status: 422 }
    );
  } finally {
    await del(url).catch(() => {
      // já respondemos ao cliente — não deixa uma falha ao apagar o blob
      // (ex.: já tinha sido apagado) virar erro pro admin
    });
  }
}
