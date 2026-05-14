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
      <nav className="nav-container">
        <Link href="/" className="nav-logo">
          <span className="logo-text-game">GAME</span>
          <span className="logo-text-boxd">BOXD</span>
        </Link>

        <div className="nav-menu">
          <Link href="/" className="nav-link-discover">
            Descubrir
          </Link>

          {usuario ? (
            <div className="nav-user-section">
              <span className="nav-user-badge">
                @{usuario.username?.toLowerCase()}
              </span>
              <Link href="/perfil" className="nav-btn-profile">
                Mi Perfil
              </Link>
              <button className="nav-btn-amigos" onClick={abrirAmigos}>
                Social
                {conteoNoLeidas > 0 && (
                  <span className="nav-badge">{conteoNoLeidas > 9 ? "9+" : conteoNoLeidas}</span>
                )}
              </button>
              <button onClick={cerrarSesion} className="nav-btn-logout">
                <span className="nav-logout-text">Salir</span>
                <svg xmlns="http://www.w3.org/2000/svg" className="nav-logout-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          ) : (
            <button
              className="nav-btn-login"
              onClick={() => window.dispatchEvent(new CustomEvent("openLogin"))}
            >
              Iniciar Sesión
            </button>
          )}
        </div>
      </nav>

      {amigosAbierto && usuario && (
        <AmigosModal userId={usuario.id} onClose={() => setAmigosAbierto(false)} />
      )}
    </>
  );
}
