import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import QRCode from "qrcode";
import PDFDocument from "pdfkit";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const tableId = searchParams.get("tableId");
  const all = searchParams.get("all") === "true";

  const restaurant = await prisma.restaurant.findUnique({
    where: { id: session.user.restaurantId },
  });
  if (!restaurant) {
    return NextResponse.json({ error: "Restaurante não encontrado" }, { status: 404 });
  }

  const tables = all
    ? await prisma.table.findMany({
        where: { restaurantId: restaurant.id },
        orderBy: { createdAt: "asc" },
      })
    : await prisma.table.findMany({
        where: { id: tableId ?? "", restaurantId: restaurant.id },
      });

  if (tables.length === 0) {
    return NextResponse.json({ error: "Mesa não encontrada" }, { status: 404 });
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const doc = new PDFDocument({ size: "A4", margin: 0 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  const pageWidth = doc.page.width;

  for (let i = 0; i < tables.length; i++) {
    const table = tables[i];
    if (i > 0) doc.addPage({ size: "A4", margin: 0 });

    const url = `${siteUrl}/r/${restaurant.slug}/m/${table.code}`;
    const qrBuffer = await QRCode.toBuffer(url, { width: 600, margin: 1 });

    doc.rect(0, 0, pageWidth, 100).fill(restaurant.brandColor || "#171717");
    doc
      .fillColor("white")
      .font("Helvetica-Bold")
      .fontSize(26)
      .text(restaurant.name, 0, 38, { align: "center", width: pageWidth });

    doc
      .fillColor("#171717")
      .font("Helvetica-Bold")
      .fontSize(36)
      .text(table.label, 0, 150, { align: "center", width: pageWidth });

    const qrSize = 320;
    doc.image(qrBuffer, (pageWidth - qrSize) / 2, 220, { width: qrSize, height: qrSize });

    doc
      .fillColor("#404040")
      .font("Helvetica")
      .fontSize(16)
      .text("Aponte a câmera do telemóvel e peça pelo cardápio digital", 60, 220 + qrSize + 30, {
        align: "center",
        width: pageWidth - 120,
      });

    doc
      .fillColor("#a3a3a3")
      .font("Helvetica")
      .fontSize(10)
      .text(url, 60, doc.page.height - 50, { align: "center", width: pageWidth - 120 });
  }

  doc.end();
  const pdfBuffer = await finished;

  const filename = all ? `qr-codes-${restaurant.slug}.pdf` : `qr-code-${tables[0].code}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
