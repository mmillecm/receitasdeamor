import type { Metadata } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import "./globals.css";
import BootstrapClient from "./bootstrap-client";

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
    <html lang="pt-BR">
      <body>
        <BootstrapClient />
        {children}
      </body>
    </html>
  );
}
