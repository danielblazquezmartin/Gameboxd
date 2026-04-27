"use client"; // Permite interactividad (estados y efectos)
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation"; // Para redirigir al usuario

export default function Navbar() {
  const [user, setUser] = useState<any>(null);
  const router = useRouter();

  // Al cargar la página, miramos si hay un usuario guardado en el navegador
  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) {
      setUser(JSON.parse(saved));
    }
  }, []);

  // Función para salir: borra el usuario y vuelve al buscador
  const cerrarSesion = () => {
    localStorage.removeItem("user"); // Borra los datos guardados
    setUser(null);                   // Actualiza la interfaz
    router.push("/");                // Envía al usuario al Home
  };

  return (
    <nav className="flex justify-between items-center mb-10 bg-zinc-900 p-5 rounded-2xl border border-white/5">
      {/* Logo de la app - Siempre lleva al buscador */}
      <Link href="/" className="font-extrabold text-2xl text-green-500 tracking-tighter hover:scale-105 transition-transform">
        GAMEBOXD
      </Link>

      <div className="flex gap-6 items-center">
        {/* Enlace básico */}
        <Link href="/" className="hover:text-green-500 transition-colors font-medium">
          Buscar
        </Link>

        {/* Si el usuario EXISTE: muestra botón de Perfil y Salir */}
        {user ? (
          <div className="flex gap-4 items-center">
            <Link href="/profile" className="bg-green-500 text-black px-4 py-2 rounded-lg font-bold hover:bg-green-600 transition-colors">
              Mi Perfil
            </Link>
            <button 
              onClick={cerrarSesion}
              className="text-zinc-500 hover:text-red-500 text-sm font-medium transition-colors"
            >
              Salir
            </button>
          </div>
        ) : (
          /* Si el usuario NO existe: muestra enlace para ir a identificarse */
          <Link 
            href="/" 
            className="text-white bg-zinc-800 px-4 py-2 rounded-lg text-sm font-bold hover:bg-zinc-700 transition-all border border-zinc-700"
          >
            Iniciar Sesión
          </Link>
        )}
      </div>
    </nav>
  );
}