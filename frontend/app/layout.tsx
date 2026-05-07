import { Geist, Geist_Mono } from "next/font/google";
import { Metadata, Viewport } from "next";
import "./globals.css";
import Aviso from "@/componentes/avisos/Aviso";

// Configuración de la fuente Geist Sans
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Configuración de la fuente Geist Mono
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// Metadatos de la aplicación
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
        {children}
        <Aviso />
      </body>
    </html>
  );
}