# Receitas de Amor ❤️

Catálogo público e sistema de gestão da confeitaria *Receitas de Amor*, construído com
**Next.js 16 (App Router) + TypeScript + Supabase** (Auth, Postgres, Realtime, Storage).

## Tecnologias

- **Next.js 16 (App Router)** — páginas, componentes de servidor e cliente num só projeto.
- **TypeScript** — tipagem que ajuda a evitar erros.
- **Supabase** — banco Postgres com RLS, login da loja, tempo real e fotos.
- **PWA** — o sistema de gestão pode ser instalado no celular e vende offline.

## Estrutura de arquivos

```
receitasdeamor/
├── app/
│   ├── layout.tsx         # Layout raiz (fontes, <html>/<body>)
│   ├── page.tsx           # Catálogo público em "/" (Server Component)
│   ├── site.module.css    # Estilos do catálogo
│   ├── manifest.ts        # Manifest do PWA
│   ├── components/        # Botão flutuante do WhatsApp
│   └── app/               # Área dos sócios em "/app" (exige a senha da loja)
├── lib/                   # Cliente Supabase, fila offline, formatação, dados da loja
├── supabase/              # Migrations SQL e passo a passo de configuração
├── public/                # Logo, ícones do PWA, service worker
└── package.json           # Dependências e scripts
```

### Conceitos importantes (Next.js App Router)

- **Server Component** (padrão): roda no servidor, não envia JavaScript extra ao
  navegador. `app/page.tsx` (catálogo) é um exemplo.
- **Client Component**: precisa de interatividade (cliques, estado). Usa a diretiva
  `"use client"` no topo do arquivo — toda a área `app/app/` funciona assim.

## Como rodar localmente

Você precisa do [Node.js](https://nodejs.org) instalado.

```bash
# instala as dependências
npm install

# sobe o site localmente (http://localhost:3000)
npm run dev

# gera a versão de produção
npm run build

# pré-visualiza o build de produção
npm run start
```

## Publicação

O plano é publicar na **Vercel** (plataforma grátis, feita para Next.js, com HTTPS
automático). Basta conectar este repositório GitHub à Vercel — o deploy acontece
sozinho a cada `git push`. O domínio próprio (DNS já registrado) será configurado
depois do primeiro teste.

## Roadmap

1. Estrutura base Next.js + TypeScript + Bootstrap. ✅
2. Publicar na Vercel e verificar se funciona e está seguro (HTTPS).
3. Conectar o domínio próprio via DNS.
4. Adicionar mais seções e receitas.
5. (Futuro) Backend para loja: carrinho, contas, pagamento (Stripe/Mercado Pago).

## Área dos sócios (`/app`) — gestão da confeitaria

PWA mobile-first com Supabase (Auth, Postgres, Realtime, Storage).

- **Schema, RLS, views e funções:** `supabase/migrations/0001_schema.sql`
- **Passo a passo de configuração (usuário da loja, variáveis):** `supabase/README.md`
- Copie `.env.example` para `.env.local` e preencha.

Estrutura:

```
app/app/            # /app — exige a senha da loja
  LojaShell.tsx     # login + barra inferior com 5 abas
  producao/         # Sugestão, Registrar, Sabores, Produtos, Ingredientes
app/manifest.ts     # manifest do PWA
public/sw.js        # service worker
lib/                # cliente Supabase, tipos, formatação, upload de fotos
```

Status: schema completo, autenticação e abas **Produção**, **Vender**, **Estoque**, **Clientes** e **Painel** prontas.
Catálogo público pronto em `/` (fotos de destaque e da sócia: ver `lib/loja.ts`).

Migrations: rode `0001_schema.sql`, `0002_vender.sql`, `0003_historico.sql`, `0004_fechar_dia_esvazia_bolsa.sql`, `0005_estoque.sql`, `0006_clientes.sql`, `0007_painel.sql` e `0008_nutricional.sql`, nessa ordem, no SQL Editor.
