"use client";
import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";

export default function Home() {
  // --- ESTADOS DE SESIÓN ---
  const [user, setUser] = useState<any>(null);
  const [isLogin, setIsLogin] = useState(true);
  const [cargando, setCargando] = useState(false);

  // --- ESTADOS DEL FORMULARIO AUTH ---
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");

  // --- ESTADOS DE JUEGOS (Tipados como arrays para evitar errores de TS) ---
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<any[]>([]);
  const [miColeccion, setMiColeccion] = useState<any[]>([]);
  const [buscandoGames, setBuscandoGames] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) {
      const parsedUser = JSON.parse(saved);
      setUser(parsedUser);
      cargarColeccion(parsedUser.id);
    }
  }, []);

  // --- FUNCIONES DE LÓGICA ---

  const ejecutarAuth = async () => {
    setCargando(true);
    try {
      const res = await fetch("http://localhost:8000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, username }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Error de autenticación");
      
      localStorage.setItem("user", JSON.stringify(data.user));
      setUser(data.user);
      window.location.reload();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setCargando(false);
    }
  };

  const buscarJuegos = async () => {
    if (!busqueda) return;
    setBuscandoGames(true);
    try {
      // Llamada al puerto 4000 (Node.js)
      const res = await fetch(`http://localhost:4000/api/buscar/${busqueda}`);
      const data = await res.json();
      
      // Validamos que la data sea un array antes de guardar
      if (Array.isArray(data)) {
        setResultados(data);
      } else {
        setResultados([]);
      }
    } catch (e) {
      console.error("Error buscando juegos", e);
      setResultados([]);
    } finally {
      setBuscandoGames(false);
    }
  };

  const guardarJuego = async (juego: any) => {
    try {
      const res = await fetch("http://localhost:4000/api/favoritos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          usuario_id: user.id, 
          titulo: juego.name,
          igdb_id: juego.id,
          cover_url: juego.cover?.url?.replace('t_thumb', 't_cover_big')
        }),
      });
      if (res.ok) {
        alert("¡Juego añadido a tu colección local!");
        cargarColeccion(user.id);
      }
    } catch (e) {
      alert("Error al guardar");
    }
  };

  const cargarColeccion = async (userId: number) => {
    try {
      const res = await fetch(`http://localhost:4000/api/favoritos/${userId}`);
      const data = await res.json();
      setMiColeccion(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Error cargando colección");
    }
  };

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-10 selection:bg-green-500/30">
      <Navbar />

      <main className="flex flex-col items-center justify-center mt-10">
        {!user ? (
          /* FORMULARIO DE ACCESO */
          <div className="w-full max-w-[400px] bg-zinc-900/50 border border-white/10 backdrop-blur-2xl p-8 rounded-[2.5rem] shadow-2xl">
            <div className="text-center mb-10">
              <h1 className="text-3xl font-extrabold">{isLogin ? "Bienvenido" : "Crea tu cuenta"}</h1>
            </div>
            <div className="space-y-4">
              {!isLogin && (
                <input 
                  type="text" 
                  placeholder="Username" 
                  className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40" 
                  onChange={(e) => setUsername(e.target.value)} 
                />
              )}
              <input 
                type="email" 
                placeholder="Email" 
                className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40" 
                onChange={(e) => setEmail(e.target.value)} 
              />
              <input 
                type="password" 
                placeholder="Contraseña" 
                className="w-full bg-black/40 border border-white/5 p-4 rounded-2xl outline-none focus:ring-2 ring-green-500/40" 
                onChange={(e) => setPassword(e.target.value)} 
              />
              <button 
                onClick={ejecutarAuth} 
                className="w-full bg-green-500 text-black font-bold py-4 rounded-2xl hover:bg-green-400 transition-all"
              >
                {cargando ? "Cargando..." : isLogin ? "Entrar" : "Registrar"}
              </button>
              <button 
                onClick={() => setIsLogin(!isLogin)} 
                className="w-full text-zinc-500 text-sm mt-4"
              >
                {isLogin ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Logueate"}
              </button>
            </div>
          </div>
        ) : (
          /* DASHBOARD PRINCIPAL */
          <div className="w-full max-w-6xl">
            <header className="mb-12 text-center">
              <h2 className="text-4xl font-black">Hola, <span className="text-green-500">{user.username}</span></h2>
              <p className="text-zinc-500">Gestiona tu biblioteca personal en MySQL</p>
            </header>

            {/* BUSCADOR */}
            <section className="mb-12">
              <div className="flex gap-4 max-w-2xl mx-auto bg-zinc-900 p-2 rounded-3xl border border-white/5">
                <input 
                  type="text" 
                  placeholder="Busca un juego para añadir..." 
                  className="flex-1 bg-transparent px-4 outline-none text-white"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && buscarJuegos()}
                />
                <button 
                  onClick={buscarJuegos} 
                  className="bg-green-500 text-black px-8 py-3 rounded-2xl font-bold hover:bg-green-400"
                >
                  {buscandoGames ? "..." : "Buscar"}
                </button>
              </div>

              {/* RESULTADOS CON PROTECCIÓN ISARRAY */}
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6 mt-12">
                {Array.isArray(resultados) && resultados.map((juego: any) => (
                  <div key={juego.id} className="group relative bg-zinc-900 rounded-2xl overflow-hidden border border-white/5 hover:border-green-500/50 transition-all">
                    <img 
                      src={juego.cover?.url?.replace('t_thumb', 't_cover_big') || 'https://via.placeholder.com/300x400'} 
                      alt={juego.name} 
                      className="w-full h-56 object-cover" 
                    />
                    <div className="p-3">
                      <p className="text-xs font-bold truncate">{juego.name}</p>
                      <button 
                        onClick={() => guardarJuego(juego)}
                        className="mt-2 w-full text-[10px] bg-white/10 hover:bg-green-500 hover:text-black py-2 rounded-lg transition-colors font-bold"
                      >
                        + AÑADIR
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <hr className="border-white/5 mb-12" />

            {/* BIBLIOTECA (XAMPP) */}
            <section className="pb-20">
              <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
                <span className="w-2 h-8 bg-green-500 rounded-full"></span>
                Tu Biblioteca Local
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6">
                {Array.isArray(miColeccion) && miColeccion.length > 0 ? (
                  miColeccion.map((item: any) => (
                    <div key={item.id} className="bg-zinc-900 rounded-2xl overflow-hidden border border-white/5">
                      <img 
                        src={item.cover_url || 'https://via.placeholder.com/150'} 
                        alt={item.titulo} 
                        className="w-full h-48 object-cover opacity-80" 
                      />
                      <div className="p-3">
                        <p className="text-xs font-bold text-green-500 truncate">{item.titulo}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-zinc-600 col-span-full text-center py-10">Biblioteca vacía.</p>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}