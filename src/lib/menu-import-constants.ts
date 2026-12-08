// Limite real de tamanho de PDF pra extração — não é um limite da Vercel
// nem do Blob (esses aguentam bem mais), é o teto prático da API da
// Anthropic pra mandar o PDF embutido em base64 numa mensagem (~32MB de
// requisição; base64 infla o arquivo original em ~33%, então o PDF cru
// precisa ficar bem abaixo disso pra sobrar margem pro resto da mensagem).
// Compartilhado entre o componente de upload (aviso rápido, sem nem tentar
// subir) e a rota de extração (checagem de verdade, server-side).
export const MAX_PDF_BYTES_FOR_EXTRACTION = 24 * 1024 * 1024;
export const MAX_PDF_MB_FOR_EXTRACTION = Math.floor(MAX_PDF_BYTES_FOR_EXTRACTION / (1024 * 1024));
