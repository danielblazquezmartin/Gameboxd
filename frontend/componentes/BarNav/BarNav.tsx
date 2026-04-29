"use client";

import "./BarNav.css";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function Navbar() {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const syncUser = () => {
      const saved = localStorage.getItem("user");
      if (saved) {
        try { setUser(JSON.parse(saved)); }
        catch { localStorage.removeItem("user"); setUser(null); }
      } else {
        setUser(null);
      }
    };
    syncUser();
    window.addEventListener("userChanged", syncUser);
    return () => window.removeEventListener("userChanged", syncUser);
  }, []);

  const cerrarSesion = () => {
    localStorage.removeItem("user");
    setUser(null);
    window.location.href = "/";
  };

  return (
    <nav className="nav-container">
      <Link href="/" className="nav-logo">
        <span className="logo-text-game">GAME</span>
        <span className="logo-text-boxd">BOXD</span>
      </Link>

      <div className="nav-menu">
        <Link href="/" className="nav-link-discover">
          Descubrir
        </Link>

        {user ? (
          <div className="nav-user-section">
            <span className="nav-user-badge">
              @{user.username?.toLowerCase()}
            </span>
            <Link href="/profile" className="nav-btn-profile">
              Mi Perfil
            </Link>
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
  );
}