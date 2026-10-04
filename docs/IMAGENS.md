# Imagens em uso — 04/10/2026

A marca foi vetorizada a partir dos dois JPEGs fornecidos em 04/10/2026: `WhatsApp Image 2026-10-04 at 15.16.47.jpeg` (logotipo completo) e `WhatsApp Image 2026-10-04 at 15.23.11.jpeg` (símbolo). Os SVGs contêm curvas e recortes transparentes, sem imagens raster embutidas ou dependência de fontes. O azul foi amostrado do logotipo (`#012a56`); a versão dark usa bege (`#e9ce9e`).

## Marca e ícones

| Arquivos | Consumidores |
| --- | --- |
| `public/logo-{light,dark}-v3.svg` | `src/componentes/marca.tsx`: cabeçalho, rodapé, autenticação, navegação do painel e prévia mobile. |
| `public/simbolo-{light,dark}-v3.svg` | Variante `compacta` de `Marca`. |
| `src/app/icon.svg` | Convenção de ícone do Next.js; adapta a cor a `prefers-color-scheme`. |
| `public/icones/agendaja-pwa-v2.svg` | Manifesto de instalação. |
| `public/icones/agendaja-pwa-v2-{192,512}.png` | Fallbacks do manifesto para instaladores que exigem PNG. Exportados do SVG. |
| `src/app/apple-icon.png` | Ícone Apple de 180 × 180; a convenção `apple-icon` aceita PNG/JPEG, não SVG. Exportado do mesmo vetor. |

## Fotos e prints preservados

As fotos e os prints permanecem nos formatos atuais. Transformar esses arquivos em contornos vetoriais altera detalhes fotográficos e a legibilidade do painel. Colocar uma imagem raster dentro de um SVG também não a vetoriza.

| Arquivos | Consumidores |
| --- | --- |
| `public/imagens/cenas-oficios-v1.webp` | `ImagemCenaOficios`: imagem base e versão para tablet. |
| `public/imagens/cenas-oficios-v2.webp` | `ImagemCenaOficios`: versão desktop. |
| `public/imagens/cenas-oficios-mobile-v1-{480,828,1280}.{avif,webp}` | Fontes responsivas e preload da imagem no celular. Todos os seis arquivos têm consumidores. |
| `public/prints/dashboard-{claro,escuro}-v3.webp` | Home, links para os prints e imagem Open Graph no layout. |
| `testes/e2e/qualidade-publica.spec.ts-snapshots/landing-*.png` | Baselines do teste visual `toHaveScreenshot`; não são imagens publicadas pela aplicação. Não foram regenerados nesta troca da marca. |

Fotos de perfis carregadas por URLs externas pertencem aos usuários e não entram na limpeza dos arquivos estáticos do repositório.

## Remoções

Foram removidos os antigos `public/logo-{light,dark}-v2.png`, `public/favicon-{light,dark}-v2.png`, `public/icones/agendaja-pwa-v1-{192,512}.png` e `src/app/icon.png`, após a substituição dos respectivos consumidores. O componente `src/componentes/logo-simbolo.tsx` foi removido por não ter imports ou chamadas e representar outra versão do símbolo.

Os JPEGs fornecidos continuam em Downloads; não foram adicionadas cópias sem uso ao projeto. Não foram removidas fotos, variantes responsivas, prints ou baselines de testes. A auditoria de uso se limita aos consumidores do checkout; URLs antigas usadas fora do projeto não são detectáveis por esse levantamento.

## Validação

Inspeção dos SVGs renderizados nos temas claro e escuro, conferência de referências locais, `npm run lint` e `git diff --check`. Build, testes unitários, E2E, regeneração dos snapshots e validação após deploy não fazem parte desta alteração.
