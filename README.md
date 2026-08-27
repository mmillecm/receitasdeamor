# Receitas de Amor ❤️

Site de receitas, construído com **Next.js (App Router) + TypeScript + Bootstrap**.
Preparado desde já para crescer e virar um **site de vendas com backend** no futuro.

## Sobre o projeto

Este repositório contém o site do projeto *Receitas de Amor*. Foi criado com
[Next.js](https://nextjs.org) (via `create-next-app`) usando o **App Router**,
que já traz suporte a **Server Components** e a **rotas de API** (backend embutido) —
exatamente o que vamos precisar para a futura loja.

## Tecnologias

- **Next.js 16 (App Router)** — framework React full-stack. Permite páginas,
  componentes de servidor e rotas de API (backend) num só projeto.
- **TypeScript** — tipagem que ajuda a evitar erros.
- **Bootstrap 5** — estilos e componentes prontos (navbar, cards, botões).
- **React 19** — biblioteca de interface (já vem com o Next.js).

## Estrutura de arquivos

```
receitasdeamor/
├── app/
│   ├── layout.tsx         # Layout raiz: importa o CSS do Bootstrap e o <html>/<body>
│   ├── page.tsx           # Página inicial (Server Component)
│   ├── like-button.tsx    # Botão "Curtidas" (Client Component, usa useState)
│   ├── bootstrap-client.tsx # Carrega o JS do Bootstrap no navegador (menu mobile)
│   └── globals.css        # Estilos globais mínimos
├── types/bootstrap.d.ts   # Declaração de tipo para o JS do Bootstrap
├── public/                # Imagens e arquivos públicos
├── next.config.ts         # Configuração do Next.js
└── package.json           # Dependências e scripts
```

### Conceitos importantes (Next.js App Router)

- **Server Component** (padrão): roda no servidor, não envia JavaScript extra ao
  navegador. `app/page.tsx` é um exemplo.
- **Client Component**: precisa de interatividade (cliques, estado). Usa a diretiva
  `"use client"` no topo do arquivo — veja `like-button.tsx` e `bootstrap-client.tsx`.
- O CSS de bibliotecas (como o Bootstrap) é importado direto no `layout.tsx`.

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
