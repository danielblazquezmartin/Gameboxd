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
    <div className="pagina-principal">
      <Navbar />

      <main className="contenido-principal">
        <div className="contenedor-interno">

          {/* Cabecera de bienvenida: solo visible si hay sesión */}
          {usuario && (
            <header className="cabecera-bienvenida">
              <div className="avatar-bienvenida">
                {usuario.foto_perfil ? (
                  <img src={usuario.foto_perfil} alt={usuario.username} />
                ) : (
                  <span className="inicial-avatar">
                    {usuario.username?.[0]?.toUpperCase()}
                  </span>
                )}
              </div>
              <h2 className="saludo">
                Hola, <span className="saludo-nombre">{usuario.username}</span>
              </h2>
              <p className="subtitulo-bienvenida">Gestiona tu biblioteca personal</p>
            </header>
          )}

          {/* Buscador de juegos y usuarios */}
          <Buscador user={usuario} />

          <hr className="separador" />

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
