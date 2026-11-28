/* eslint-disable @next/next/no-img-element -- fotos vêm do Supabase Storage (URL pública) */
import type { Metadata } from "next";
import Link from "next/link";
import { Cormorant_Garamond } from "next/font/google";
import { createClient } from "@supabase/supabase-js";
import { FOTO_DESTAQUE, FOTO_HISTORIA, linkPedido, linkWhatsAppLoja } from "@/lib/loja";
import WhatsAppButton from "./components/WhatsAppButton";
import styles from "./site.module.css";

const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["300", "400", "500"], display: "swap" });

export const metadata: Metadata = {
  title: "Receitas de Amor · Confeitaria natural",
  description: "Bolos, brownies, tortas e biscoitos sem glúten e sem lactose, feitos com ingredientes naturalmente saudáveis.",
};

// O catálogo é refeito a cada minuto (preços, fotos e "Disponível hoje").
export const revalidate = 60;

interface ItemCatalogo {
  produto: string;
  sabor: string;
  descricao: string | null;
  foto_url: string | null;
  preco_venda: number;
  disponivel: boolean;
}

async function carregarCatalogo(): Promise<{ grupos: { produto: string; itens: ItemCatalogo[] }[]; erro: boolean }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chave) return { grupos: [], erro: true };

  // Visitante anônimo: só enxerga a view "catalogo" (sem custo, estoque, clientes ou vendas).
  const sb = createClient(url, chave, { auth: { persistSession: false } });
  const { data, error } = await sb.from("catalogo").select("*");
  if (error || !data) return { grupos: [], erro: true };

  const porProduto = new Map<string, ItemCatalogo[]>();
  for (const item of data as ItemCatalogo[]) {
    porProduto.set(item.produto, [...(porProduto.get(item.produto) ?? []), item]);
  }
  const grupos = [...porProduto.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "pt-BR"))
    .map(([produto, itens]) => ({
      produto,
      // Dentro de cada produto, os disponíveis hoje primeiro.
      itens: itens.sort((a, b) => Number(b.disponivel) - Number(a.disponivel) || a.sabor.localeCompare(b.sabor, "pt-BR")),
    }));
  return { grupos, erro: false };
}

const brl = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v));

export default async function Home() {
  const { grupos, erro } = await carregarCatalogo();

  return (
    <div className={styles.site}>
      <header className={styles.menu}>
        <nav className={styles.menuLinks} aria-label="Seções">
          <a href="#historia">Nossa história</a>
          <a href="#doces">Doces</a>
        </nav>
        <Link href="/" className={styles.logo} aria-label="Receitas de Amor — início">
          <img src="/logo-menu.png" alt="Receitas de Amor · Confeitaria natural" width={232} height={138} />
        </Link>
        <nav className={`${styles.menuLinks} ${styles.menuDireita}`} aria-label="Pedidos">
          <a href={linkWhatsAppLoja()} target="_blank" rel="noopener noreferrer">
            Fazer pedido
          </a>
        </nav>
      </header>

      <section className={styles.destaque} aria-label="Foto de destaque">
        {FOTO_DESTAQUE ? (
          <img src={FOTO_DESTAQUE} alt="Cookie de chocolate da Receitas de Amor" fetchPriority="high" />
        ) : (
          <div className={styles.fotoReservada}>
            <img src="/coracaologo.png" alt="" aria-hidden />
          </div>
        )}
      </section>

      <section id="historia" className={styles.boasVindas}>
        <div className={styles.boasVindasTexto}>
          <h1 className={serif.className}>
            Bem-vinda(o) à
            <br />
            Receitas de Amor
          </h1>
          <p>
            Tudo começou com uma intolerância alimentar e duas despensas em casa: uma para mim e outra para a família. Um dia, no
            mercado, senti o chamado de Deus para cuidar da saúde de quem eu amo — e decidi que a nossa casa teria uma só mesa.
          </p>
          <p>
            Vieram meses de testes com receitas sem glúten e sem lactose, muitos erros, cursos, uma pós-graduação em Nutrição e
            ainda mais testes, até a família começar a pedir mais. O melhor elogio virou rotina: “Isso não tem trigo? Nem parece
            que é saudável!”.
          </p>
          <p>
            Hoje reabrimos as portas com bolos, brownies, tortas e biscoitos feitos com ingredientes naturalmente saudáveis — e
            com muito amor.
          </p>
          <div className={styles.botoes}>
            <a href="#doces" className={styles.botao}>
              Ver os doces →
            </a>
            <a href={linkWhatsAppLoja()} target="_blank" rel="noopener noreferrer" className={styles.botaoSecundario}>
              Pedir pelo WhatsApp →
            </a>
          </div>
        </div>
        <div className={styles.moldura}>
          {FOTO_HISTORIA ? (
            <img src={FOTO_HISTORIA} alt="Logo da Receitas de Amor · Confeitaria natural" />
          ) : (
            <div className={styles.fotoReservada}>
              <img src="/coracaologo.png" alt="" aria-hidden />
            </div>
          )}
        </div>
      </section>

      <main id="doces" className={styles.doces}>
        <p className={styles.sobretitulo}>conheça</p>
        <h2 className={`${serif.className} ${styles.tituloSecao}`}>nossos doces</h2>

        {erro && <p className={styles.aviso}>O catálogo está indisponível no momento. Chame a gente no WhatsApp!</p>}
        {!erro && grupos.length === 0 && <p className={styles.aviso}>Em breve, novidades por aqui.</p>}

        {grupos.map(({ produto, itens }) => (
          <section key={produto} className={styles.grupo} aria-labelledby={`p-${produto}`}>
            <h3 id={`p-${produto}`} className={`${serif.className} ${styles.produto}`}>
              {produto}
            </h3>
            <div className={styles.cards}>
              {itens.map((d) => (
                <article key={d.sabor} className={styles.card}>
                  <div className={styles.cardFoto}>
                    {d.foto_url ? (
                      <img src={d.foto_url} alt={`${d.produto} ${d.sabor}`} loading="lazy" />
                    ) : (
                      <div className={styles.fotoReservada}>
                        <img src="/coracaologo.png" alt="" aria-hidden />
                      </div>
                    )}
                    <span className={d.disponivel ? styles.seloDisponivel : styles.seloEncomenda}>
                      {d.disponivel ? "Disponível hoje" : "Sob encomenda"}
                    </span>
                  </div>
                  <div className={styles.cardCorpo}>
                    <p className={styles.sobretitulo}>{d.produto}</p>
                    <h4 className={serif.className}>{d.sabor}</h4>
                    {d.descricao && <p className={styles.descricao}>{d.descricao}</p>}
                    <div className={styles.cardRodape}>
                      <strong>{brl(d.preco_venda)}</strong>
                      <a
                        href={linkPedido(d.produto, d.sabor)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.botaoPedir}
                      >
                        Pedir pelo WhatsApp
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </main>

      <footer className={styles.rodape}>
        <img src="/logo-menu.png" alt="" aria-hidden width={140} height={83} />
        <p>Confeitaria natural · sem glúten e sem lactose</p>
        <Link href="/app" className={styles.areaSocios}>
          Área dos sócios
        </Link>
      </footer>

      <WhatsAppButton />
    </div>
  );
}
