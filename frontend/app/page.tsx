"use client";
import { useState, useEffect } from "react";
import Navbar from "@/componentes/BarNav/BarNav";
import LoginModal from "@/componentes/LoginModal/LoginModal";
import Buscador from "@/componentes/Buscador/Buscador";
import TopJuegos from "@/componentes/TopJuegos/TopJuegos";
import "./visualPrin/paginaPrin.css";
import "./globals.css";

export default function page() {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) {
      try { setUser(JSON.parse(saved)); } catch {}
    }
  }, []);

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-10 selection:bg-green-500/30">
      <Navbar />

      <main className="flex flex-col items-center justify-center mt-10">
        <div className="w-full max-w-6xl">

          {user && (
            <header className="mb-12 text-center flex flex-col items-center gap-4">
              <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-green-500/40 bg-zinc-900 flex items-center justify-center">
                {user.foto_perfil ? (
                  <img src={user.foto_perfil} alt={user.username} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-3xl font-black text-green-500">
                    {user.username?.[0]?.toUpperCase()}
                  </span>
                )}
              </div>
              <h2 className="text-4xl font-black">
                Hola, <span className="text-green-500">{user.username}</span>
              </h2>
              <p className="text-zinc-500">Gestiona tu biblioteca personal</p>
            </header>
          )}

          <Buscador user={user} />

          <hr className="border-white/5 mb-12" />

          <TopJuegos />

        </div>
      </main>

      <LoginModal onLogin={(u) => setUser(u)} />
    </div>
  );
}
