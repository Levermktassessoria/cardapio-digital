// Tabela simples — linha 56px, divisor fino, cabeçalho sem preenchimento
// (deixa o dado falar, igual a referência). Não é um componente de tabela
// genérico com paginação/ordenação; é só o estilo compartilhado pra listas
// tipo "mais vendidos"/"mais vistos" do Dashboard e afins.
export function Table({ children }: { children: React.ReactNode }) {
  return <table className="w-full text-sm">{children}</table>;
}

export function TableHeaderRow({ children }: { children: React.ReactNode }) {
  return <tr className="text-xs font-medium text-text-muted">{children}</tr>;
}

export function TableHeaderCell({ children, align = "left" }: { children: React.ReactNode; align?: "left" | "right" }) {
  return <th className={`pb-2 font-medium ${align === "right" ? "text-right" : "text-left"}`}>{children}</th>;
}

export function TableRow({ children }: { children: React.ReactNode }) {
  return <tr className="h-14 border-t border-border hover:bg-bg">{children}</tr>;
}

export function TableCell({ children, align = "left" }: { children: React.ReactNode; align?: "left" | "right" }) {
  return <td className={`text-text ${align === "right" ? "text-right" : "text-left"}`}>{children}</td>;
}
