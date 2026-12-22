# Wishlist

Caderno de desejos pessoal: itens com foto, preço, link, categoria e prioridade, com totais, tempo real e instalação como app.

Stack: Vite, React 19, TypeScript, Motion, Supabase (Postgres, Auth, Realtime, Storage), funções da Vercel em `api/`, `react-icons/fa6`.

## Rodando localmente

Requisitos: Node 22+, pnpm 10, Docker Desktop.

```powershell
pnpm install
```

```powershell
pnpm exec supabase start
```

```powershell
pnpm exec supabase status -o env
```

Crie um `.env.local` com as variáveis de `.env.example`, usando os valores locais do comando acima.

```powershell
pnpm dev
```

Na primeira vez, abra `http://localhost:5173/registro` e crie a conta `admin@example.test` (já autorizada pelo `supabase/seed.sql`) com a senha que quiser.

Para verificar os tipos:

```powershell
pnpm exec tsc --noEmit
```

## Produção

Veja `docs/DEPLOY.md`. Design e plano em `docs/superpowers/`.
