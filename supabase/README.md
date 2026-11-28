# Supabase — configuração

## 1. Criar o projeto

1. Crie um projeto em https://supabase.com.
2. Em **SQL Editor**, rode o conteúdo de `migrations/0001_schema.sql`
   (cria tabelas, RLS, views, funções, bucket `fotos` e Realtime).

## 2. Criar o usuário único da loja

1. **Authentication → Providers → Email**: deixe habilitado, mas em
   **Authentication → Sign In / Providers** desligue **Allow new users to sign up**.
2. **Authentication → Users → Add user → Create new user**: e-mail da loja
   (ex.: `loja@receitasdeamor.com.br`), a senha compartilhada pelos sócios e marque
   **Auto Confirm User**.
3. Marque esse usuário como "da loja" (é isso que o RLS verifica). No SQL Editor:

   ```sql
   update auth.users
   set raw_app_meta_data = raw_app_meta_data || '{"loja": true}'
   where email = 'loja@receitasdeamor.com.br';
   ```

   `app_metadata` só pode ser alterado com a chave de serviço, então nenhum outro
   usuário consegue se dar esse acesso.

## 3. Variáveis de ambiente do app

Copie `.env.example` para `.env.local` e preencha com os dados de
**Project Settings → API**:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_... (ou a chave anon eyJ...)
NEXT_PUBLIC_LOJA_EMAIL=loja@receitasdeamor.com.br
```

A chave `anon` é pública por natureza; quem protege os dados é o RLS.
Nunca coloque a `service_role` no app.

## Regras de acesso

| Quem | O que acessa |
| --- | --- |
| Sessão da loja (`app_metadata.loja = true`) | Todas as tabelas, views e funções |
| Visitante anônimo | Só a view `catalogo` (sem custo, estoque, clientes ou vendas) e as fotos públicas |
