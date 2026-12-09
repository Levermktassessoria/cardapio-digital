// Normaliza telefone pra servir de chave de identificação do Customer —
// mesmo telefone (digitado com espaço/traço/parêntese diferente) sempre
// precisa cair na mesma linha. Mantém o "+" na frente se já veio com
// código de país; não assume nenhum país por padrão (fica pro formulário
// de cadastro decidir se quer sugerir +351 como prefixo, isso é decisão de
// UI, não desta função).
export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}
