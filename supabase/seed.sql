-- Apenas ambiente local. Em produção o e-mail real é inserido pelo SQL Editor (docs/DEPLOY.md).
insert into public.admins (email) values ('admin@example.test') on conflict do nothing;
