import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Personalizamos los metadatos para tu proyecto
export const metadata: Metadata = {
  title: "Gameboxd | Tu Biblioteca de Juegos",
  description: "La red social definitiva para coleccionistas de videojuegos.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es" // Cambiado a español
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`} // Añadida clase 'dark'
    >
      <body className="min-h-full flex flex-col bg-black text-zinc-100 overflow-x-hidden">
        {/* Aquí podrías envolver el children en un Context Provider si decides usarlo en el futuro */}
        {children}
      </body>
    </html>
  );
}