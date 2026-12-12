// Tag pequena de categoria embaixo do nome do prato, igual ao padrão
// observado na referência (ver replica/design/recon-visual-restora.md) —
// nunca a cor/ícone deles, só o posicionamento.
export function CategoryTag({ children }: { children: React.ReactNode }) {
  return <span className="block text-[11px] font-medium text-accent-end">{children}</span>;
}
