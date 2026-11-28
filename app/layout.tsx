import type { Metadata } from "next";
import { Poppins, Pacifico, Great_Vibes, Belleza } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: "swap",
});

const pacifico = Pacifico({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-pacifico",
  display: "swap",
});

const greatVibes = Great_Vibes({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-great-vibes",
  display: "swap",
});

const belleza = Belleza({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-belleza",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Receitas de Amor",
  description: "Receitas simples e especiais feitas com carinho.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${poppins.variable} ${pacifico.variable} ${greatVibes.variable} ${belleza.variable}`}>
      <body>
        {children}
      </body>
    </html>
  );
}
