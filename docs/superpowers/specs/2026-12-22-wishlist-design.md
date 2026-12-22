# Wishlist: documento de design

Data: 22/12/2026. Referência de código: `../wedding`.

## Intenção

Lista de compras pessoal, de um único usuário, para anotar o que se quer comprar, separar por categoria e acompanhar preço, link e imagem. Precisa ser simples de usar e ter acabamento premium, com identidade própria e sem cara de template.

## Objetivos

- Cadastrar itens com imagem (link, colar ou enviar arquivo), título, descrição, preço e link de referência.
- Criar, editar e excluir categorias.
- Marcar itens como comprados e ver totais, gastos e pendentes, por categoria.
- Definir prioridade, buscar, filtrar e ordenar.
- Navegação, troca de tema, PWA e comportamento de voltar iguais aos do Wedding.
- Atualização em tempo real entre aparelhos.
- Entradas animadas em sequência e scroll reveal em todas as telas e overlays.

## Fora do escopo

- Outros usuários, compartilhamento ou link público.
- Preenchimento automático a partir do link da loja.
- Quantidade, carrinho, pagamento, alerta de preço.
- Modo offline e notificações.

## O que seria fracasso

- Cara de dashboard genérico.
- Animação que atrasa o uso: nada fica esperando animação para ser clicável.
- Overlay que não fecha pelo voltar do celular, ou voltar que sai da página com overlay aberto.

## Abordagens consideradas

1. **Copiar a casca do Wedding e redesenhar a identidade (escolhida).** Reaproveita sidebar, barra do celular, tema, gerenciamento de histórico, campo de imagem, rascunhos e API de rehospedagem. Custo: herda decisões do Wedding e os dois projetos evoluem separados.
2. **Do zero.** Código sem herança, mas reescreve partes difíceis que já funcionam.
3. **Pacote compartilhado entre os dois.** Evita duplicação, mas exige mexer no Wedding, que já está pronto.

## Stack

Vite, React, TypeScript, Motion, React Router, Zod, Supabase (Postgres, Auth, Realtime, Storage), funções serverless da Vercel, `react-icons/fa6`, Vitest, pnpm. Mesmas versões do Wedding.

## Identidade: "Caderneta"

Caderno de anotações com recibo. Referência visual: direção C dos mockups.

| Token | Claro | Escuro |
|---|---|---|
| fundo | `#f4efdf` | `#0e1d18` |
| superfície | `#fdfaef` | `#142720` |
| tinta | `#15332a` | `#ece6d0` |
| texto secundário | `#647369` | `#8ea396` |
| linha | `#d8d2bc` | `#27403a` |
| manteiga (destaque) | `#f0c653` | `#f0c653` |

- Fontes hospedadas no app: Instrument Serif (títulos), DM Sans (texto), DM Mono (valores).
- Elementos próprios: linhas com pontilhado até o preço, miniatura redonda, check circular, recibo com borda picotada, barra de progresso em manteiga.
- No tema claro, manteiga serve só de preenchimento. Texto em destaque usa um âmbar escuro, para manter contraste.

## Telas

| Rota | Conteúdo |
|---|---|
| `/login` | E-mail e senha, ou link de acesso por e-mail. |
| `/registro` | Criação da única conta. |
| `/nova-senha` | Definir senha nova, aberta pelo link de "Esqueci a senha". |
| `/` | Visão geral: recibo de totais por categoria, itens de prioridade alta, últimos adicionados e últimos comprados. |
| `/desejos` | Abas **Itens** e **Categorias** (`?aba=categorias`). `?novo=1` abre o cadastro. |

**Itens.** Linhas agrupadas por categoria, em ordem alfabética com "Sem categoria" por último, e subtotal no cabeçalho de cada grupo. O recibo considera todos os itens, independentemente dos filtros. Busca, chips de categoria, filtro (por comprar, comprados, todos) e ordenação (prioridade, menor preço, maior preço, recentes, nome). O padrão é "por comprar", ordenado por prioridade. "Comprados" funciona como histórico, do mais recente ao mais antigo. No desktop o recibo fica fixo à direita. No celular ele vira uma faixa com o total, que expande ao toque.

**Detalhe do item.** Toque na linha abre galeria de imagens, descrição, link, prioridade e as ações comprar ou desfazer, editar e excluir.

**Cadastro.** Tela cheia, com vários itens de uma vez e rascunho salvo no navegador, como o "Novo item" do Wedding. Só o título é obrigatório. Imagem, preço, link, descrição e categoria são opcionais. Prioridade começa em média. Até 8 imagens por item, e a primeira é a principal.

**Categorias.** Lista com nome, ícone, quantidade de itens e valor pendente. Criar e editar em overlay: nome e ícone escolhido de um conjunto curado do Font Awesome 6. Excluir uma categoria move os itens para "Sem categoria".

**Navegação.** Sidebar recolhível no desktop (Ctrl+B) e barra flutuante no celular, com três entradas: Visão geral, Desejos e Conta. Conta traz tema, alterar senha e sair.

## Overlays

Um único componente base, usado por todos:

- Fecha pelo botão voltar, pelo gesto de voltar, por Esc, pelo X e arrastando para baixo no toque.
- Celular: tudo abre como painel que sobe de baixo. Cadastro e edição ocupam a tela inteira.
- Desktop: cadastro, edição e detalhe em tela cheia; confirmações em cartão centralizado; conta em popover.
- Overlays empilhados fecham um de cada vez.
- O arraste começa na alça ou no cabeçalho, para não brigar com a rolagem do conteúdo.
- Fechar uma edição com alterações não salvas pede confirmação. O cadastro não pede, porque o rascunho é salvo.

## Animações

- Um componente `Reveal` único: cada elemento entra quando fica visível, em sequência de 60 a 90 ms, uma vez por visita à tela.
- Vale para login, registro, visão geral, itens, categorias, overlays e estados vazios.
- Os valores dos totais contam até o número final, e a barra de progresso preenche.
- Marcar como comprado risca a linha e anima o check.
- Troca de tema em círculo a partir do toque (View Transitions), como no Wedding. Atalho Ctrl+Alt+T.
- `prefers-reduced-motion` desliga deslocamentos e sequências.

## Dados

- `categories`: `id`, `name` (1 a 60, único sem diferenciar maiúsculas), `icon`, `created_at`, `updated_at`.
- `items`: `id`, `category_id` (nulo quando sem categoria), `title` (1 a 200), `description` (até 2000), `price_cents` (opcional, não negativo), `images text[]` (até 8), `source_url`, `priority` (1 a 3), `purchased_at` (nulo enquanto não comprado), `created_at`, `updated_at`.
- `admins`: `email`.
- `rate_limits` e a função `hit_rate_limit`, para a API de imagens.
- Bucket `item-images`: leitura pública por URL com nome aleatório, escrita só do admin. Excluir item apaga as imagens dele.

Itens sem preço aparecem como "sem preço" e não entram nos totais.

## Segurança e acesso

- RLS em todas as tabelas. Só `authenticated` com e-mail em `admins` lê e escreve (`is_admin()`). `anon` não lê nada.
- Um gatilho em `auth.users` recusa o cadastro de qualquer e-mail que não esteja em `admins`. Por isso o cadastro de usuários fica ligado no Supabase local e, em produção, até a conta ser criada.
- Em produção, a confirmação de e-mail fica ligada e, logo após criar a conta, o cadastro de novos usuários é desligado no painel do Supabase. `/registro` então informa que o cadastro está encerrado.
- O e-mail real não entra em migration nem no repositório: é inserido em `admins` pelo SQL Editor. O `seed.sql` local usa `admin@example.test`.
- Senha com no mínimo 8 caracteres.
- A API de imagens exige admin, limita a taxa e bloqueia endereços internos (SSRF), como no Wedding.

## Tempo real

Gatilhos em `items` e `categories` enviam broadcast para o canal privado `wishlist`. Uma policy em `realtime.messages` só libera o canal para o admin. Ao receber o evento, o app busca os dados de novo. Ao voltar a conexão ou o foco, também busca.

## PWA

Como no Wedding: manifest estático, ícones gerados por script (192, 512, maskable e apple-touch), `display: standalone`, cor da barra acompanhando o tema, sem service worker.

## API e ambiente

- `api/rehost-image`: baixa a imagem do link, converte para WebP e salva no Storage. O `pnpm dev` também a serve, o que o Wedding não faz hoje.
- `api/keepalive`: cron diário para o Supabase gratuito não pausar.
- Cabeçalhos de segurança e reescritas em `vercel.json`, como no Wedding.
- Supabase local nas portas 563xx, para conviver com o Wedding. Exige o Docker ligado.

| Variável | Tipo na Vercel |
|---|---|
| `VITE_SUPABASE_URL` | Config |
| `VITE_SUPABASE_ANON_KEY` | Config |
| `SUPABASE_URL` | Config |
| `SUPABASE_ANON_KEY` | Config |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret |
| `CRON_SECRET` | Secret |

## Publicação

`docs/DEPLOY.md` traz o passo a passo. A criação das contas e dos projetos no Supabase e na Vercel é feita pelo dono. Ordem: criar o projeto, `db push`, inserir o e-mail em `admins`, ligar a confirmação de e-mail, configurar URLs, publicar na Vercel, criar a conta e desligar novos cadastros. O e-mail padrão do Supabase tem limite baixo e restrições de destinatário; se a confirmação não chegar, configurar SMTP próprio.

## Testes

- Unidade: preço, totais, agrupamento, ordenação e filtros.
- Banco: `anon` e usuário não admin sem acesso, cadastro fora de `admins` recusado, broadcast disparado, exclusão de categoria.
- API: autenticação e bloqueio de SSRF na rehospedagem.
- Manual no navegador: desktop e celular, claro e escuro, voltar e arraste em cada overlay.

## Decisões minhas, para você conferir

- Só o título é obrigatório no cadastro.
- Três níveis de prioridade: baixa, média, alta.
- Categorias com ícone, sem cor própria, para preservar a paleta.
- Total gasto usa o preço do item. Se pagou outro valor, edite o preço.
- Imagens em bucket público com nomes aleatórios: quem tiver o link exato vê a imagem.
- E-mail do dono fora do repositório.

## A critério de quem constrói

Organização de arquivos, detalhes de CSS, curvas e durações das animações, conjunto exato de ícones.
