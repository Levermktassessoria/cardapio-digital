# Recon map: SipFlow (Web)

Scope: o cardápio visual voltado ao cliente (cards de prato com foto, navegação por
categorias, badges, página de boas-vindas da mesa) e o dashboard de insights por
prato (visualizações, mais vistos, sugestões) voltado ao dono — **não** o produto
inteiro. SipFlow não tem carrinho/pedido/pagamento; isso já existe no nosso app e
fica de fora do que é "clonado" aqui.
For: cardapio-digital (nosso próprio SaaS de cardápio + pedidos), como upgrade do
visual do cardápio público e como inspiração pro dashboard do admin.
Date: 2026-11-28

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | marketing site | https://sipfloweb.com/ | pitch, preços, seções (dados, "em ação", fotos/vídeo) |
| 2 | exemplo real — página de boas-vindas da mesa | https://francisco.sipfloweb.com | logo, slogan, 2 CTAs (menu / avaliação Google), Wi-Fi |
| 3 | exemplo real — cardápio | https://francisco.sipfloweb.com/discover?from=hub | cards de prato, categorias, badges |
| 4 | demo do dashboard (estático, ilustrativo) | https://sipfloweb.com/demo/painel-em-acao.html | métricas, gráfico, tabela "mais vistos" |

Não há conta de dono acessível publicamente (o painel real do SipFlow exige login
de cliente pagante) — o dashboard foi inferido a partir do demo estático da
landing page, marcado como tal nos campos "confidence" abaixo.

## Core loop

O cliente lê o cardápio por QR/NFC na mesa como uma experiência visual (fotos
grandes, uma categoria de cada vez) em vez de uma lista de texto; o dono vê quais
pratos geram mais visualização/interesse e ajusta cardápio e preços a partir disso.

## Screens

| ID | screen | route / como chegar | propósito | componentes-chave | estados vistos |
| --- | --- | --- | --- | --- | --- |
| S01 | Boas-vindas da mesa | `<slug>.sipfloweb.com` (NFC/QR) | ponto de entrada, marca do restaurante | logo/wordmark, 2 botões CTA, nota de Wi-Fi | preenchido |
| S02 | Cardápio (discover) | `/discover?from=hub` | navegar pratos por categoria | abas horizontais de categoria, card de prato, badge | preenchido |
| S03 | Dashboard do dono (demo) | `/demo/painel-em-acao.html` | ver desempenho do cardápio | cards de métrica, gráfico de linha, tabela "mais vistos", sugestões | preenchido (dados de exemplo) |

Estados não observados (produto fechado por login): vazio (cardápio sem fotos
ainda), erro, prato esgotado, mobile vs. desktop lado a lado.

## Flows

```
F01 Cliente explora o cardápio a partir da mesa
    S01 boas-vindas -> S02 cardápio (categoria por categoria, scroll vertical)
    happy path clicks: 1 (botão "Explore Menu")
    edge: restaurante sem Google Review configurado (botão correspondente some)

F02 Dono identifica um prato parado e reage
    S03 dashboard -> tabela "mais vistos" -> sugestão de ação (destacar/ajustar preço)
    happy path clicks: 0 (é leitura) + 1 pra agir (ex: ir editar o prato)
    edge: restaurante novo sem 7 dias de dados ainda
```

## Components

| componente | variantes | estados | usado em |
| --- | --- | --- | --- |
| Card de prato | com foto, sem foto (placeholder), com botão "Customize" | default, bestseller/seasonal (badge) | S02 |
| Aba de categoria | ativa, inativa | default, hover | S02 |
| Botão CTA grande | primário (Explore Menu), secundário (Google Review) | default | S01 |
| Card de métrica | com variação %/valor (ex: +12%, +24%) | default | S03 |
| Tabela "mais vistos" | colunas: prato, visualizações, pedidos, conversão | default | S03 |
| Gráfico de linha | "toques por horário" | default | S03 |
| Cartão de sugestão | texto de ação contextual (destacar, ajustar preço) | default | S03 |

## Inferred data model

```
MenuItemView   menuItemId, restaurantId, viewedAt
               evidence: tabela "mais vistos" em S03 (coluna "visualizações")
               confidence: medium (métrica existe, mecanismo exato de captura é inferido)

MenuItemBadge  menuItemId, type (BEST_SELLER | SEASONAL)
               evidence: badges visíveis nos cards em S02
               confidence: high

TableVisit     tableId, startedAt (NFC "toque no cartão")
               evidence: métrica "toques no cartão" + gráfico "toques por horário" em S03
               confidence: guess (nome exato do evento não é público)
```

Relacionamentos: Restaurant 1-n MenuItem; MenuItem 1-n MenuItemView; MenuItem 1-n
MenuItemBadge; Restaurant 1-n Table; Table 1-n TableVisit.

No nosso schema já existente (`prisma/schema.prisma`), isso mapeia para: adicionar
`viewCount`/`badges` ao `MenuItem`, e um evento de visualização simples (podemos
reaproveitar o pixel de tracking que já existe, só que gravado no nosso banco
também, não só no Meta/GA).

## Feature matrix

Ver `features.csv`. Must: 5, should: 4, could: 3, skip: 2.

## Out of scope (cannot or should not be cloned)

- Cartões físicos NFC e o programa de "25 cartões incluídos no setup" — é
  hardware/logística do SipFlow, não uma funcionalidade de software.
- Os vídeos/fotos profissionais que o SipFlow vende à parte (cotação tipo
  "R$3.000") — produção de conteúdo de terceiros, não algo pra replicar em código.
- Qualquer dado real de clientes do SipFlow (ex: o cardápio do "Francisco") — só
  usado como referência de layout, nunca copiado (nome, fotos, textos).

## Size

Screens 3, flows 2, entities 3 (novas, somando ao schema existente). Partes
difíceis: nenhuma é realmente difícil — é sobretudo trabalho de design visual
(cards com foto grande, tipografia, espaçamento) e um contador de visualizações
simples. Size: **S** (cabe numa sessão, já que é um upgrade visual sobre um app
que já existe, não um clone do zero).
