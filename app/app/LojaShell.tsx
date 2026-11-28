"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { LOJA_EMAIL, mensagemErro, supabase, supabaseConfigurado } from "@/lib/supabase";
import { NotificacoesProvider } from "./Notificacoes";
import { BotaoHistorico } from "./historico/naoVistos";

// Na ordem do dia a dia da confeitaria: produzir → estocar → acompanhar → clientes → vender.
const ABAS = [
  { href: "/app/producao", rotulo: "Produção", icone: "🧁" },
  { href: "/app/estoque", rotulo: "Estoque", icone: "📦" },
  { href: "/app/painel", rotulo: "Painel", icone: "📊" },
  { href: "/app/clientes", rotulo: "Clientes", icone: "👥" },
  { href: "/app", rotulo: "Vendas", icone: "🛒" },
];

export default function LojaShell({ children }: { children: React.ReactNode }) {
  const [sessao, setSessao] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
    if (!supabaseConfigurado) return;
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => setSessao(data.session));
    const { data } = sb.auth.onAuthStateChange((_ev, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabaseConfigurado) {
    return (
      <div className="loja centro">
        <div className="cartao">
          <h1>Configuração pendente</h1>
          <p className="sutil">
            Preencha <code>NEXT_PUBLIC_SUPABASE_URL</code>, <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> e{" "}
            <code>NEXT_PUBLIC_LOJA_EMAIL</code> em <code>.env.local</code> (veja <code>supabase/README.md</code>).
          </p>
        </div>
      </div>
    );
  }

  if (sessao === undefined) return <div className="loja centro sutil">Carregando…</div>;
  if (!sessao) return <Login />;

  return (
    <div className="loja">
      <NotificacoesProvider>
        <header className="barra-topo">
          <Link href="/app" className="marca">
            Receitas de Amor
          </Link>
          <BotaoHistorico />
        </header>
        <main className="conteudo">{children}</main>
        <BarraAbas />
      </NotificacoesProvider>
    </div>
  );
}

function BarraAbas() {
  const path = usePathname();
  return (
    <nav className="abas" aria-label="Seções">
      {ABAS.map((a) => {
        const ativa = a.href === "/app" ? path === "/app" : path.startsWith(a.href);
        return (
          <Link key={a.href} href={a.href} className={ativa ? "aba ativa" : "aba"} aria-current={ativa ? "page" : undefined}>
            <span aria-hidden>{a.icone}</span>
            {a.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

function Login() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(null);
    const { error } = await supabase().auth.signInWithPassword({ email: LOJA_EMAIL, password: senha });
    setEnviando(false);
    if (error) setErro(error.message.includes("Invalid") ? "Senha incorreta." : mensagemErro(error));
  }

  return (
    <div className="loja centro">
      <form className="cartao login" onSubmit={entrar}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" width={72} height={72} />
        <h1>Área dos sócios</h1>
        <label className="campo">
          Senha da loja
          {/* username oculto ajuda o gerenciador de senhas do celular a salvar a senha */}
          <input type="email" name="username" value={LOJA_EMAIL} autoComplete="username" readOnly hidden />
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            autoFocus
          />
        </label>
        {erro && <p className="erro">{erro}</p>}
        <button className="btn primario" disabled={enviando || !senha}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
        <Link href="/" className="sutil link-discreto">
          Voltar ao catálogo
        </Link>
      </form>
    </div>
  );
}
