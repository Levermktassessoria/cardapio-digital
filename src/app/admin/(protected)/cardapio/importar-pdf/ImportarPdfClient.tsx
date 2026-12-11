"use client";

import { useState } from "react";
import Link from "next/link";
import { upload } from "@vercel/blob/client";
import { importExtractedMenu, type ReviewedCategory } from "@/lib/actions/menu-import";
import { MAX_PDF_BYTES_FOR_EXTRACTION, MAX_PDF_MB_FOR_EXTRACTION } from "@/lib/menu-import-constants";

type CategoryOption = { id: string; name: string };
type EnvironmentOption = { id: string; name: string };

type ExtractedItem = { name: string; description: string | null; price: number | null };
type ExtractedCategory = { name: string; items: ExtractedItem[] };

type DraftItem = {
  name: string;
  description: string;
  priceEuros: string;
  environmentId: string;
};

type DraftCategory = {
  key: string;
  mode: "new" | "existing";
  newName: string;
  existingCategoryId: string;
  items: DraftItem[];
};

// Compara ignorando maiúsculas/acentos/espaço nas pontas — usado só pra
// pré-selecionar "mesclar com {categoria existente}" quando o nome extraído
// bate exatamente com uma categoria que o restaurante já tem (ex.:
// reimportar o mesmo cardápio depois de reimpresso). Sem correspondência
// aproximada de propósito — "Entradas" vs "Entradinhas" bater sozinho seria
// pior que não bater nada, porque um admin distraído clica em "mesclar" sem
// notar.
function normalizeForMatch(name: string) {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function isValidPriceInput(value: string) {
  const n = Number(value.replace(",", "."));
  return value.trim() !== "" && Number.isFinite(n) && n > 0;
}

export function ImportarPdfClient({
  categories,
  environments,
  apiConfigured,
  usage,
}: {
  categories: CategoryOption[];
  environments: EnvironmentOption[];
  apiConfigured: boolean;
  usage: { used: number; limit: number };
}) {
  const [step, setStep] = useState<"upload" | "review" | "result">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftCategory[]>([]);
  const [defaultEnvironmentId, setDefaultEnvironmentId] = useState(environments[0]?.id ?? "");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{ categoriesCreated: number; itemsCreated: number } | null>(null);

  async function handleExtract() {
    if (!file) return;
    if (file.size > MAX_PDF_BYTES_FOR_EXTRACTION) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setError(
        `Esse PDF tem ${sizeMb}MB — o máximo pra extrair de uma vez é ${MAX_PDF_MB_FOR_EXTRACTION}MB. Tente comprimir o PDF (reduzir a qualidade das fotos/scans) ou dividir em partes menores e importar separadamente.`
      );
      return;
    }
    setExtracting(true);
    setError(null);
    try {
      const blob = await upload(file.name, file, {
        access: "public",
        handleUploadUrl: "/api/cardapio/importar-pdf/blob-upload",
      });
      const res = await fetch("/api/cardapio/importar-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: blob.url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha ao extrair o cardápio.");

      const extracted = data.categories as ExtractedCategory[];
      const existingByNormalizedName = new Map(categories.map((c) => [normalizeForMatch(c.name), c]));

      const nextDraft: DraftCategory[] = extracted.map((cat, i) => {
        const match = existingByNormalizedName.get(normalizeForMatch(cat.name));
        return {
          key: `${i}-${cat.name}`,
          mode: match ? "existing" : "new",
          newName: cat.name,
          existingCategoryId: match?.id ?? categories[0]?.id ?? "",
          items: cat.items.map((item) => ({
            name: item.name,
            description: item.description ?? "",
            priceEuros: item.price !== null ? String(item.price) : "",
            environmentId: defaultEnvironmentId,
          })),
        };
      });
      setDraft(nextDraft);
      setStep("review");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao extrair o cardápio.");
    } finally {
      setExtracting(false);
    }
  }

  function updateCategory(key: string, patch: Partial<DraftCategory>) {
    setDraft((prev) => prev.map((c) => (c.key === key ? { ...c, ...patch } : c)));
  }

  function updateItem(categoryKey: string, index: number, patch: Partial<DraftItem>) {
    setDraft((prev) =>
      prev.map((c) =>
        c.key !== categoryKey
          ? c
          : { ...c, items: c.items.map((it, i) => (i === index ? { ...it, ...patch } : it)) }
      )
    );
  }

  function removeItem(categoryKey: string, index: number) {
    setDraft((prev) =>
      prev.map((c) => (c.key !== categoryKey ? c : { ...c, items: c.items.filter((_, i) => i !== index) }))
    );
  }

  function removeCategory(key: string) {
    setDraft((prev) => prev.filter((c) => c.key !== key));
  }

  function applyDefaultEnvironmentToAll(environmentId: string) {
    setDefaultEnvironmentId(environmentId);
    setDraft((prev) => prev.map((c) => ({ ...c, items: c.items.map((it) => ({ ...it, environmentId })) })));
  }

  const hasInvalidPrice = draft.some((c) => c.items.some((it) => !isValidPriceInput(it.priceEuros)));
  const totalItems = draft.reduce((sum, c) => sum + c.items.length, 0);

  async function handleImport() {
    setImporting(true);
    setError(null);
    try {
      const payload: ReviewedCategory[] = draft
        .filter((c) => c.items.length > 0)
        .map((c) =>
          c.mode === "existing"
            ? {
                mode: "existing" as const,
                categoryId: c.existingCategoryId,
                items: c.items.map((it) => ({
                  name: it.name,
                  description: it.description || null,
                  priceEuros: Number(it.priceEuros.replace(",", ".")),
                  environmentId: it.environmentId,
                })),
              }
            : {
                mode: "new" as const,
                name: c.newName,
                items: c.items.map((it) => ({
                  name: it.name,
                  description: it.description || null,
                  priceEuros: Number(it.priceEuros.replace(",", ".")),
                  environmentId: it.environmentId,
                })),
              }
        );
      const res = await importExtractedMenu(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setResult({ categoriesCreated: res.categoriesCreated, itemsCreated: res.itemsCreated });
      setStep("result");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao importar.");
    } finally {
      setImporting(false);
    }
  }

  function reset() {
    setStep("upload");
    setFile(null);
    setDraft([]);
    setResult(null);
    setError(null);
  }

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Importar cardápio em PDF</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Suba o PDF do cardápio (digital ou foto/escaneamento) — a IA extrai categorias, pratos e preços. Nada é
          criado até você revisar e confirmar.
        </p>
      </div>

      <p className="text-xs text-neutral-400">
        {usage.used}/{usage.limit} importações de PDF usadas este mês.
      </p>

      {!apiConfigured && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          A importação por IA ainda não está configurada neste ambiente (falta a chave de API no servidor) — fale
          com a agência antes de tentar importar.
        </p>
      )}

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {step === "upload" && (
        <div className="space-y-3 rounded-xl border bg-white p-5">
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm"
          />
          <button
            onClick={handleExtract}
            disabled={!file || extracting || !apiConfigured}
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {extracting ? "Extraindo… (pode levar até 1 minuto)" : "Extrair cardápio"}
          </button>
        </div>
      )}

      {step === "review" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-white p-3">
            <label className="text-sm font-medium text-neutral-700">Ambiente padrão pros pratos:</label>
            <select
              value={defaultEnvironmentId}
              onChange={(e) => applyDefaultEnvironmentToAll(e.target.value)}
              className="rounded-lg border px-2 py-1.5 text-sm"
            >
              {environments.map((env) => (
                <option key={env.id} value={env.id}>
                  {env.name}
                </option>
              ))}
            </select>
            <span className="text-xs text-neutral-400">(pode trocar por prato abaixo)</span>
          </div>

          {draft.map((category) => (
            <div key={category.key} className="space-y-3 rounded-xl border bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={category.mode === "new" ? "__new__" : category.existingCategoryId}
                  onChange={(e) =>
                    updateCategory(category.key, {
                      mode: e.target.value === "__new__" ? "new" : "existing",
                      existingCategoryId: e.target.value === "__new__" ? category.existingCategoryId : e.target.value,
                    })
                  }
                  className="rounded-lg border px-2 py-1.5 text-sm"
                >
                  <option value="__new__">+ Nova categoria</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      Mesclar com &quot;{c.name}&quot;
                    </option>
                  ))}
                </select>
                {category.mode === "new" && (
                  <input
                    value={category.newName}
                    onChange={(e) => updateCategory(category.key, { newName: e.target.value })}
                    className="flex-1 rounded-lg border px-2.5 py-1.5 text-sm font-medium"
                  />
                )}
                <button
                  onClick={() => removeCategory(category.key)}
                  className="ml-auto text-xs text-red-600 hover:underline"
                >
                  Remover categoria
                </button>
              </div>

              <div className="space-y-2">
                {category.items.map((item, index) => (
                  <div key={index} className="flex flex-wrap items-center gap-2 rounded-lg border p-2">
                    <input
                      value={item.name}
                      onChange={(e) => updateItem(category.key, index, { name: e.target.value })}
                      placeholder="Nome"
                      className="min-w-[140px] flex-1 rounded border px-2 py-1 text-sm"
                    />
                    <input
                      value={item.description}
                      onChange={(e) => updateItem(category.key, index, { description: e.target.value })}
                      placeholder="Descrição (opcional)"
                      className="min-w-[160px] flex-[2] rounded border px-2 py-1 text-sm"
                    />
                    <input
                      value={item.priceEuros}
                      onChange={(e) => updateItem(category.key, index, { priceEuros: e.target.value })}
                      placeholder="Preço"
                      className={`w-20 rounded border px-2 py-1 text-sm ${
                        !isValidPriceInput(item.priceEuros) ? "border-red-400 bg-red-50" : ""
                      }`}
                    />
                    <select
                      value={item.environmentId}
                      onChange={(e) => updateItem(category.key, index, { environmentId: e.target.value })}
                      className="rounded border px-2 py-1 text-sm"
                    >
                      {environments.map((env) => (
                        <option key={env.id} value={env.id}>
                          {env.name}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => removeItem(category.key, index)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Remover
                    </button>
                  </div>
                ))}
                {category.items.some((it) => !isValidPriceInput(it.priceEuros)) && (
                  <p className="text-xs text-red-600">Preço não identificado em algum prato — preencha manualmente.</p>
                )}
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={reset}
              className="rounded-lg border px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleImport}
              disabled={importing || hasInvalidPrice || totalItems === 0}
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {importing ? "Importando…" : `Importar ${totalItems} prato(s)`}
            </button>
          </div>
        </div>
      )}

      {step === "result" && result && (
        <div className="space-y-3 rounded-xl border bg-white p-5">
          <p className="text-sm text-neutral-700">
            Importado: {result.categoriesCreated} categoria(s) nova(s) e {result.itemsCreated} prato(s).
          </p>
          <div className="flex gap-2">
            <Link href="/admin/cardapio" className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white">
              Ver cardápio
            </Link>
            <button onClick={reset} className="rounded-lg border px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-50">
              Importar outro PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
