import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Permite que Next.js gestione mejor las rutas de archivos estáticos y estilos */
  reactStrictMode: true,
  // Si usas imágenes externas (como las de IGDB), añádelas aquí también
  images: {
    domains: ['images.igdb.com'],
  },
};

export default nextConfig;