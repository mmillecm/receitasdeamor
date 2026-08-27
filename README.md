# Receitas de Amor ❤️

Site estático de receitas, feito com **React + TypeScript + Bootstrap** e gerado com **Vite**.

## Sobre o projeto

Este repositório é o site do projeto *Receitas de Amor*. Ele foi criado como uma
página estática simples e será publicado em uma plataforma gratuita (Vercel/Netlify/GitHub Pages).

## Tecnologias

- **React 18** — biblioteca para construir a interface.
- **TypeScript** — adiciona tipos ao JavaScript, ajudando a evitar erros.
- **Bootstrap 5** — framework de estilos (CSS e JS) para deixar o site bonito e responsável.
- **Vite** — ferramenta que cria o projeto e serve/empacota os arquivos rapidamente.

## Estrutura de arquivos

```
receitasdeamor/
├── index.html        # Página inicial (HTML base)
├── src/
│   ├── main.tsx      # Entrada do app (importa Bootstrap e React)
│   ├── App.tsx       # Componente principal (a página em si)
│   ├── index.css     # Estilos próprios
│   └── App.css       # Estilos do Vite (não usado nesta versão)
├── public/           # Arquivos públicos (favicon, imagens)
└── package.json      # Lista de dependências e comandos
```

## Como rodar localmente

Você precisa do [Node.js](https://nodejs.org) instalado.

```bash
# instala as dependências
npm install

# sobe o site localmente (http://localhost:5173)
npm run dev

# gera a versão de produção na pasta dist/
npm run build

# pré-visualiza o build de produção
npm run preview
```

## Publicação

O site é estático (só arquivos HTML/CSS/JS). A pasta `dist/` gerada pelo
`npm run build` é o que deve ser enviado para a plataforma de hospedagem.
O domínio próprio (DNS já registrado) será configurado após o primeiro teste de publicação.

## Roadmap

1. Estrutura base React + TypeScript + Bootstrap. ✅
2. Publicar em plataforma gratuita e verificar se funciona e está seguro.
3. Conectar o domínio próprio via DNS.
4. Adicionar mais seções e receitas.
