import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Salão da Guilda · Custodes",
  description: "O salão da Guilda Custodes. Consulte o mural de missões, os registros dos aventureiros, o Mercado Valebriano e os arquivos de Astrus.",
  icons: { icon: "/favicon.svg" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
