// Moldura de celular reutilizada em todo lugar que precisa mostrar uma
// prévia em miniatura do cardápio real (Central de modelos, editor de
// modelo, boas-vindas) — só a moldura; quem fica dentro (normalmente o
// MenuView com embedded) cuida do próprio fundo/decoração/scroll interno.
export function PhoneMockup({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto w-[260px] rounded-[2.5rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-xl">
      <div className="relative h-[520px] w-full overflow-hidden rounded-[1.75rem] bg-white">
        <div className="absolute left-1/2 top-0 z-20 h-5 w-24 -translate-x-1/2 rounded-b-xl bg-neutral-900" />
        {/* scrollbar escondida de propósito — o mockup deve parecer um
            celular de verdade, nunca mostrar a barrinha de rolagem do
            navegador, mesmo quando o conteúdo precisa rolar */}
        <div className="scrollbar-hide h-full overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
