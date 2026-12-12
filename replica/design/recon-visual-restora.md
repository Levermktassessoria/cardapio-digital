# Recon visual — Restora (Behance, segunda referência)

https://www.behance.net/gallery/259214503/Restora-Restaurant-Management-Dashboard

Objetivo desta recon: evoluir o Dashboard que já existe (preto/branco/
gradiente laranja, claro/escuro, ver `recon-visual-sarie.md` da primeira
rodada) — não recomeçar o design system do zero. Griffando aqui só os
padrões NOVOS que vale trazer.

## O que o case mostra (telas: Dashboard, Orders, Menu, Tables)

- **Header**: saudação + "Welcome back", busca central, sino, avatar+nome+
  cargo, chevron. À direita dos KPIs: dropdown "Today ▾" + botão "Filter ▾"
  separado — **decisão: não copiar esse padrão de dropdown**, nosso
  `DateRangeFilter` (pills com destaque) já resolve isso melhor pro pedido
  do usuário (mostrar visualmente qual preset tá selecionado) e vai ganhar
  o seletor por card em cima dele, não ser substituído.
- **4 KPIs em linha**: ícone circular colorido no canto, valor grande,
  selo de variação (`+10% vs yesterday` verde / vermelho) — já é
  basicamente o nosso `StatCard`, mantém.
- **Chart principal + lista lateral** (2 colunas, ~65/35): gráfico de área
  suave com gradiente preenchido sob a linha, grid de fundo sutil, eixo
  com horas — muito mais "gráfico de verdade" que nossas barras atuais.
  Lista lateral ("Top Selling Items"): ícone do prato, nome, **tag de
  categoria pequena colorida embaixo do nome** (ex. "Fast food" em laranja
  claro), contagem de pedidos alinhada à direita. **Essa tag de categoria
  é o padrão de posicionamento que o usuário pediu pra replicar.**
- **Tabela "Recent Orders"**: busca + ícone de filtro no header do card,
  colunas com status em chip colorido (Preparing/Completed/Cancelled).
- **Orders**: busca + dropdowns de Status/período, coluna "Priority" (selo
  VIP), coluna "Actions" (ver/editar/mais), paginação numerada embaixo.
- **Menu**: filtros em linha (Category/Availability/Stock Status/Sort by) +
  busca, tabela de itens, paginação; **painel lateral de alertas acionáveis**
  (Out of stock / Low stock, borda colorida à esquerda, botão
  Restock/Reorder) — padrão bom pra manter em mente pra uma rodada futura
  de Cardápio/Estoque, fora de escopo agora.
- **Tables**: legenda de cores (Available/Occupied/Reserved/Cleaning),
  grade de cards de mesa com borda colorida por status, painel lateral de
  reservas + alertas — já é essencialmente o que `FloorPlanCanvas`/
  `TableListPanel` fazem hoje, fora de escopo agora.

## O que NUNCA é copiado

Logo "Restora", nome do projeto, paleta de marca deles (`#F97316` laranja
deles — o nosso já é `#964812→#FF9843`, fixo, não muda), ícones específicos
(usamos lucide-react), fonte usada por eles é Inter — já é a mesma
categoria que já usamos, sem problema, mas nunca puxar o arquivo deles.

## Decisão de escopo desta rodada

Aplicar nesta rodada, só no Dashboard (seções principal + takeaway):
1. Gráfico de área maior/melhor pro "Vendas por dia e hora" (substitui as
   barras por um SVG de área com gradiente, grid sutil, mais alto).
2. Tag de categoria embaixo do nome do prato nas listas (mais vendidos,
   menos pedidos, mais vistos — mesa e takeaway).
3. Seletor de data por card (ícone de calendário) nos cards de gráfico e
   lista mais importantes, independente do seletor da página, com reset
   automático quando a data da página muda.
4. Modal grande ao clicar nesses mesmos cards, com versão ampliada +
   seletor de data próprio.

Fora de escopo (fica pra reskin futuro de Cardápio/Mesas/Pedidos, já
combinado antes): painel de alertas de estoque, dropdowns de Orders/Menu,
paginação numerada, legenda de cores de mesas.
