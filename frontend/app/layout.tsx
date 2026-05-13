// Layout raíz de Next.js (app/layout.tsx).
// Se aplica a todas las páginas. Define las fuentes, el viewport, los metadatos del sitio
// y monta el componente <Aviso> que muestra los toasts globales en cualquier página.
import { Geist, Geist_Mono } from "next/font/google";
import { Metadata, Viewport } from "next";
import "./globals.css";
import Aviso from "@/componentes/avisos/Aviso";
import InicializadorOffline from "@/componentes/InicializadorOffline";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Gameboxd",
  description: "Tu diario de videojuegos",
  icons: {
    icon: "/icon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <InicializadorOffline />
        {children}
        {/* Aviso se monta aquí para que los toasts sean accesibles desde cualquier página */}
        <Aviso />
      </body>
    </html>
  );
}
