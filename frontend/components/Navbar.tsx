"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function Navbar() {
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch (e) {
        localStorage.removeItem("user");
      }
    }
  }, []);

  const cerrarSesion = () => {
    localStorage.removeItem("user");
    setUser(null);
    
    // Usamos refresh para limpiar estados residuales antes de redirigir
    router.refresh(); 
    router.push("/");
    
    // Opcional: Forzar recarga si notas que el Home no cambia solo
    // window.location.href = "/";
  };

  return (
    <nav className="flex justify-between items-center mb-10 bg-zinc-900/80 backdrop-blur-md p-5 rounded-3xl border border-white/5 sticky top-0 z-50 shadow-2xl">
      {/* Logo */}
      <Link href="/" className="font-black text-2xl text-green-500 tracking-tighter hover:scale-105 transition-transform flex items-center gap-2">
        <span className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></span>
        GAMEBOXD
      </Link>

      <div className="flex gap-8 items-center">
        <Link href="/" className="text-zinc-400 hover:text-green-500 transition-colors text-sm font-bold uppercase tracking-widest">
          Descubrir
        </Link>

        {user ? (
          <div className="flex gap-6 items-center">
            {/* Badge de Usuario */}
            <span className="text-zinc-500 text-xs font-mono hidden md:block">
              @{user.username?.toLowerCase()}
            </span>
            
            <Link href="/profile" className="bg-white text-black px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-green-500 hover:text-black transition-all shadow-lg shadow-white/5">
              Mi Perfil
            </Link>
            
            <button 
              onClick={cerrarSesion}
              className="group flex items-center gap-2 text-zinc-500 hover:text-red-500 transition-colors"
            >
              <span className="text-xs font-bold uppercase tracking-tighter">Salir</span>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        ) : (
          <Link 
            href="/" 
            className="bg-green-500 text-black px-6 py-2.5 rounded-xl text-sm font-bold hover:bg-green-400 transition-all shadow-lg shadow-green-500/20"
          >
            Iniciar Sesión
          </Link>
        )}
      </div>
    </nav>
  );
}