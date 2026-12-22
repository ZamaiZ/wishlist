# Publicação em produção (Supabase remoto + Vercel)

As contas e os projetos no Supabase e na Vercel são criados por você. Siga na ordem.

## 1. Supabase remoto

1. Crie um projeto em https://supabase.com/dashboard (a região São Paulo reduz a latência) e guarde a senha do banco.
2. No terminal, dentro do repositório:

   ```powershell
   pnpm exec supabase login
   ```

   ```powershell
   pnpm exec supabase link --project-ref SEU_PROJECT_REF
   ```

   ```powershell
   pnpm exec supabase db push
   ```

3. No **SQL Editor**, autorize o seu e-mail, em minúsculas. Faça isso **antes** de criar a conta, porque o banco recusa e-mails fora desta lista. Não coloque o e-mail real em arquivo do repositório.

   ```sql
   insert into public.admins (email) values ('voce@exemplo.com');
   ```

4. Em **Authentication → Sign In / Providers → Email**: deixe o provedor ligado, **Confirm email** ligado e, por enquanto, **Allow new users to sign up** ligado. Defina o tamanho mínimo de senha como 8.
5. Em **Authentication → URL Configuration**: *Site URL* com o endereço final e, em *Redirect URLs*, exatamente `https://SEU-DOMINIO/` e `https://SEU-DOMINIO/nova-senha`.
6. O e-mail padrão do Supabase tem limite baixo por hora e só entrega para membros da organização. Se a confirmação não chegar, configure um SMTP próprio em **Authentication → SMTP Settings** (Resend, Brevo etc.).

## 2. Vercel

1. Importe o repositório. O framework é detectado como Vite (build `pnpm build`, saída `dist`).
2. Em **Settings → Environment Variables** (Production):

   | Variável | Valor | Tipo |
   | --- | --- | --- |
   | `VITE_SUPABASE_URL` | Project URL | Config |
   | `VITE_SUPABASE_ANON_KEY` | chave anon (vai para o navegador) | Config |
   | `SUPABASE_URL` | Project URL | Config |
   | `SUPABASE_ANON_KEY` | chave anon | Config |
   | `SUPABASE_SERVICE_ROLE_KEY` | chave service_role | **Secret** |
   | `CRON_SECRET` | texto aleatório longo | **Secret** |

   Nunca use o prefixo `VITE_` numa chave secreta: tudo com esse prefixo vai para o navegador.
3. Faça o deploy.

## 3. Sua conta

1. Abra `https://SEU-DOMINIO/registro`, crie a conta e confirme pelo e-mail.
2. Volte ao Supabase e **desligue "Allow new users to sign up"**.

Se a tela disser que o cadastro está encerrado antes de você se cadastrar, confira **Authentication → Users** e apague contas que você não reconhece.

## Manutenção

- O cron diário `/api/keepalive` evita que o Supabase gratuito pause o projeto. Confira em **Vercel → Cron Jobs**.
- Para reverter uma publicação: **Vercel → Deployments → Promote to Production** na versão anterior. Migrations não se desfazem sozinhas.
