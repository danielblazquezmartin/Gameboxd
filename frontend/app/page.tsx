"use client";
// Página principal (ruta /).
// Muestra el saludo al usuario logueado, el buscador, el feed de seguidos y el Top 20.
// El usuario se lee de localStorage para evitar un flash de contenido sin sesión.
import { useState, useEffect } from "react";
import Navbar from "@/componentes/BarNav/BarNav";
import LoginModal from "@/componentes/LoginModal/LoginModal";
import Buscador from "@/componentes/Buscador/Buscador";
import TopJuegos from "@/componentes/TopJuegos/TopJuegos";
import SiguiendoFeed from "@/componentes/SiguiendoFeed/SiguiendoFeed";
import "./visualPrin/paginaPrin.css";
import "./globals.css";

export default function PaginaPrincipal() {
  const [usuario, setUsuario] = useState<any>(null);

  useEffect(() => {
    const guardado = localStorage.getItem("user");
    if (guardado) {
      try { setUsuario(JSON.parse(guardado)); } catch {}
    }
  }, []);

  return (
    <div className="min-h-screen bg-black text-white px-3 py-2 md:p-10 selection:bg-green-500/30">
      <Navbar />

      <main className="flex flex-col items-center justify-center mt-4 md:mt-10">
        <div className="w-full max-w-6xl">

          {/* Cabecera de bienvenida: solo visible si hay sesión */}
          {usuario && (
            <header className="mb-6 md:mb-12 text-center flex flex-col items-center gap-2 md:gap-4">
              <div className="w-16 h-16 md:w-24 md:h-24 rounded-full overflow-hidden border-2 border-green-500/40 bg-zinc-900 flex items-center justify-center">
                {usuario.foto_perfil ? (
                  <img src={usuario.foto_perfil} alt={usuario.username} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-2xl md:text-3xl font-black text-green-500">
                    {usuario.username?.[0]?.toUpperCase()}
                  </span>
                )}
              </div>
              <h2 className="text-2xl md:text-4xl font-black">
                Hola, <span className="text-green-500">{usuario.username}</span>
              </h2>
              <p className="text-zinc-500 text-sm">Gestiona tu biblioteca personal</p>
            </header>
          )}

          {/* Buscador de juegos y usuarios */}
          <Buscador user={usuario} />

          <hr className="border-white/5 mb-6 md:mb-12" />

          {/* Feed de reseñas recientes de los usuarios seguidos (solo con sesión) */}
          {usuario && <SiguiendoFeed userId={usuario.id} />}

          {/* Grid Top 20 + panel de filtros por género */}
          <TopJuegos />

        </div>
      </main>

      {/* Modal de login/registro global; llama a setUsuario al completar */}
      <LoginModal onLogin={(u) => setUsuario(u)} />
    </div>
  );
}
