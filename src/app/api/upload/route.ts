import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { put } from "@vercel/blob";
import { authOptions } from "@/lib/auth";

// Em produção (com BLOB_READ_WRITE_TOKEN definido), guarda no Vercel Blob —
// é o que sobrevive a deploys. Sem o token (dev local), cai pro filesystem
// local em public/uploads, que é mais simples pra testar sem configurar nada.

type UploadKind = "photo" | "model_glb" | "model_usdz";

// Um "kind" por tipo de upload (em vez de inferir do mime/extensão) — o
// cliente já sabe o que está mandando, então a validação aqui é só conferir
// que bate, não adivinhar. Navegadores não são confiáveis pro mime-type de
// .glb/.usdz (muitos mandam vazio ou application/octet-stream), por isso a
// checagem principal é a extensão do nome do arquivo + a assinatura binária
// (os primeiros bytes), não o `file.type`.
const UPLOAD_CONFIG: Record<
  UploadKind,
  {
    extension: string;
    maxBytes: number;
    errorLabel: string;
    // assinatura nos primeiros bytes do arquivo — barato de checar (já tenho
    // o buffer em memória de qualquer forma) e pega um arquivo errado com a
    // extensão trocada, sem precisar validar o formato inteiro (não vale a
    // pena pra um upload de admin autenticado, baixo volume)
    magicBytes: number[];
  }
> = {
  photo: {
    extension: "", // múltiplas extensões válidas, tratado à parte abaixo
    maxBytes: 5 * 1024 * 1024,
    errorLabel: "Imagem (máximo 5MB)",
    magicBytes: [],
  },
  model_glb: {
    extension: ".glb",
    maxBytes: 50 * 1024 * 1024,
    errorLabel: "Modelo 3D .glb (máximo 50MB)",
    magicBytes: [0x67, 0x6c, 0x54, 0x46], // "glTF"
  },
  model_usdz: {
    extension: ".usdz",
    maxBytes: 25 * 1024 * 1024,
    errorLabel: "Modelo 3D .usdz (máximo 25MB)",
    magicBytes: [0x50, 0x4b, 0x03, 0x04], // assinatura de ZIP
  },
};

const PHOTO_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function matchesMagicBytes(buffer: Buffer, signature: number[]) {
  if (signature.length === 0) return true;
  if (buffer.length < signature.length) return false;
  return signature.every((byte, i) => buffer[i] === byte);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }
  if (!session.user.restaurantId) {
    return NextResponse.json({ error: "Sem restaurante associado" }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  const kind = (formData.get("kind") as UploadKind | null) ?? "photo";
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Ficheiro não enviado" }, { status: 400 });
  }
  const config = UPLOAD_CONFIG[kind];
  if (!config) {
    return NextResponse.json({ error: "Tipo de upload inválido" }, { status: 400 });
  }

  let extension: string;
  if (kind === "photo") {
    extension = PHOTO_EXTENSIONS[file.type] ?? "";
    if (!extension) {
      return NextResponse.json({ error: "Formato inválido. Use JPG, PNG ou WebP." }, { status: 400 });
    }
  } else {
    const nameLower = file.name.toLowerCase();
    if (!nameLower.endsWith(config.extension)) {
      return NextResponse.json({ error: `Formato inválido. Use um arquivo ${config.extension}.` }, { status: 400 });
    }
    extension = config.extension.slice(1);
  }

  if (file.size > config.maxBytes) {
    return NextResponse.json({ error: `${config.errorLabel} excedido.` }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesMagicBytes(buffer, config.magicBytes)) {
    return NextResponse.json({ error: "O conteúdo do arquivo não bate com a extensão informada." }, { status: 400 });
  }

  const filename = `${randomUUID()}.${extension}`;
  const pathname = `uploads/${session.user.restaurantId}/${filename}`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(pathname, buffer, {
      access: "public",
      contentType: file.type || undefined,
    });
    return NextResponse.json({ url: blob.url });
  }

  const dir = path.join(process.cwd(), "public", "uploads", session.user.restaurantId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, filename), buffer);
  return NextResponse.json({ url: `/${pathname}` });
}
