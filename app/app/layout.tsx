import type { Metadata, Viewport } from "next";
import LojaShell from "./LojaShell";
import "./loja.css";

export const metadata: Metadata = {
  title: "Receitas de Amor · Loja",
  description: "Gestão da confeitaria",
  appleWebApp: { capable: true, title: "RdA Loja", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#b5485d",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function LojaLayout({ children }: { children: React.ReactNode }) {
  return <LojaShell>{children}</LojaShell>;
}
