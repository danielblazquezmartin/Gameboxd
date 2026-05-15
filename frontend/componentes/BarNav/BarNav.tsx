// Barra de navegación global.
// Lee la sesión de localStorage y escucha los eventos 'userChanged' y 'userLoggedIn'
// para actualizarse sin recargar la página.
// Sondea las notificaciones no leídas cada 30 segundos para mantener el badge actualizado.
"use client";

import "./BarNav.css";
import Link from "next/link";
import { useEffect, useState } from "react";
import AmigosModal from "@/componentes/amigos/AmigosModal";

export default function Navbar() {
  const [usuario, setUsuario] = useState<any>(null);
  const [amigosAbierto, setAmigosAbierto] = useState(false);
  const [conteoNoLeidas, setConteoNoLeidas] = useState(0);

  useEffect(() => {
    const sincronizarUsuario = () => {
      const guardado = localStorage.getItem("user");
      if (guardado) {
        try { setUsuario(JSON.parse(guardado)); }
        catch { localStorage.removeItem("user"); setUsuario(null); }
      } else {
        setUsuario(null);
        setConteoNoLeidas(0);
      }
    };
    sincronizarUsuario();
    window.addEventListener("userChanged", sincronizarUsuario);
    window.addEventListener("userLoggedIn", sincronizarUsuario);
    return () => {
      window.removeEventListener("userChanged", sincronizarUsuario);
      window.removeEventListener("userLoggedIn", sincronizarUsuario);
    };
  }, []);

  useEffect(() => {
    if (!usuario) return;
    const cargarConteo = async () => {
      try {
        const res = await fetch(`/api/notificaciones/count/${usuario.id}`);
        if (res.ok) setConteoNoLeidas((await res.json()).count || 0);
      } catch {}
    };
    cargarConteo();
    const intervalo = setInterval(cargarConteo, 30000);
    return () => clearInterval(intervalo);
  }, [usuario]);

  const cerrarSesion = () => {
    localStorage.removeItem("user");
    setUsuario(null);
    window.location.href = "/";
  };

  const abrirAmigos = () => {
    setAmigosAbierto(true);
    if (conteoNoLeidas > 0 && usuario) {
      setConteoNoLeidas(0);
      fetch(`/api/notificaciones/leidas/todas/${usuario.id}`, { method: "PUT" }).catch(() => {});
    }
  };

  return (
    <>
      <nav className="barra-nav">

        {/* ── Logo ── */}
        <Link href="/" className="logo-nav">
          <span className="texto-game">GAME</span>
          <span className="texto-boxd">BOXD</span>
        </Link>

        <div className="menu-nav">
          <Link href="/" className="enlace-descubrir">Descubrir</Link>

          {/* ── Menú con sesión activa ── */}
          {usuario ? (
            <div className="seccion-usuario">
              {/* Alias en monoespaciado; oculto en móvil */}
              <span className="etiqueta-usuario">@{usuario.username?.toLowerCase()}</span>

              <Link href="/perfil" className="btn-perfil-nav">Mi Perfil</Link>

              {/* Botón Social: abre el modal de amigos y marca notificaciones como leídas */}
              <button className="btn-amigos-nav" onClick={abrirAmigos}>
                Social
                {conteoNoLeidas > 0 && (
                  <span className="badge-notificaciones">{conteoNoLeidas > 9 ? "9+" : conteoNoLeidas}</span>
                )}
              </button>

              {/* Botón cerrar sesión: texto oculto en móvil, solo icono */}
              <button onClick={cerrarSesion} className="btn-salir-nav">
                <span className="texto-salir">Salir</span>
                <svg xmlns="http://www.w3.org/2000/svg" className="icono-salir" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          ) : (
            /* Dispara el evento global que abre el LoginModal */
            <button
              className="btn-iniciar-sesion"
              onClick={() => window.dispatchEvent(new CustomEvent("openLogin"))}
            >
              Iniciar Sesión
            </button>
          )}
        </div>
      </nav>

      {/* Modal de amigos/notificaciones; se monta solo cuando está abierto */}
      {amigosAbierto && usuario && (
        <AmigosModal userId={usuario.id} onClose={() => setAmigosAbierto(false)} />
      )}
    </>
  );
}
