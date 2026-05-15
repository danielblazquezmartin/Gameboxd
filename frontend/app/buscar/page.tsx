// Página de búsqueda dedicada (ruta /buscar).
// Permite buscar juegos vía IGDB o usuarios por nombre de usuario.
// Desde los resultados de usuarios se puede seguir/dejar de seguir directamente.
"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/componentes/BarNav/BarNav";
import LoginModal from "@/componentes/LoginModal/LoginModal";

type Tab = "juegos" | "usuarios";

export default function PaginaBuscar() {
  const router = useRouter();
  const [usuario, setUsuario] = useState<any>(null);
  const [tab, setTab] = useState<Tab>("juegos");
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(false);

  const [juegos, setJuegos] = useState<any[]>([]);
  const [usuarios, setUsuarios] = useState<any[]>([]);
  // Set con los IDs de usuarios a los que el usuario logueado ya sigue
  const [siguiendo, setSiguiendo] = useState<Set<number>>(new Set());

  useEffect(() => {
    const guardado = localStorage.getItem("user");
    if (guardado) setUsuario(JSON.parse(guardado));
  }, []);

  // Busca juegos (IGDB) o usuarios según la pestaña activa
  const buscar = async () => {
    if (!busqueda.trim()) return;
    setCargando(true);
    setJuegos([]);
    setUsuarios([]);
    try {
      if (tab === "juegos") {
        const res = await fetch(`/api/buscar/${encodeURIComponent(busqueda.trim())}`);
        const data = await res.json();
        setJuegos(Array.isArray(data) ? data : []);
      } else {
        const res = await fetch(`/api/usuarios/buscar?q=${encodeURIComponent(busqueda.trim())}`);
        const data = await res.json();
        const lista = Array.isArray(data) ? data : [];
        setUsuarios(lista);
        // Para cada usuario encontrado, comprueba si el usuario logueado ya le sigue
        if (usuario) {
          const checks = await Promise.all(
            lista.map((u: any) =>
              fetch(`/api/seguir/${usuario.id}/${u.id}`)
                .then((r) => r.json())
                .then((d) => (d.siguiendo ? u.id : null))
                .catch(() => null)
            )
          );
          setSiguiendo(new Set(checks.filter(Boolean)));
        }
      }
    } finally {
      setCargando(false);
    }
  };

  // Alterna el seguimiento de un usuario; actualiza el Set de forma optimista
  const alternarSeguir = async (idDestino: number) => {
    if (!usuario) return;
    const yaSigue = siguiendo.has(idDestino);
    // Actualización optimista: cambia el estado antes de esperar la respuesta del servidor
    setSiguiendo((prev) => {
      const next = new Set(prev);
      yaSigue ? next.delete(idDestino) : next.add(idDestino);
      return next;
    });
    try {
      if (yaSigue) {
        await fetch(`/api/seguir/${usuario.id}/${idDestino}`, { method: "DELETE" });
      } else {
        await fetch("/api/seguir", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seguidor_id: usuario.id, seguido_id: idDestino }),
        });
      }
    } catch {
      // Revertir si falla la petición
      setSiguiendo((prev) => {
        const next = new Set(prev);
        yaSigue ? next.add(idDestino) : next.delete(idDestino);
        return next;
      });
    }
  };

  // Al cambiar de pestaña se limpian los resultados anteriores
  const cambiarTab = (t: Tab) => {
    setTab(t);
    setJuegos([]);
    setUsuarios([]);
  };

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-10">
      <Navbar />

      <main className="max-w-4xl mx-auto mt-10">
        <h1 className="text-3xl font-black mb-8">Buscar</h1>

        {/* Selector de pestaña: Juegos / Usuarios */}
        <div className="flex gap-2 mb-6 bg-zinc-900 p-1 rounded-2xl w-fit border border-white/5">
          {(["juegos", "usuarios"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => cambiarTab(t)}
              className={`px-6 py-2 rounded-xl font-bold text-sm transition-all capitalize ${
                tab === t ? "bg-green-500 text-black" : "text-zinc-400 hover:text-white"
              }`}
            >
              {t === "juegos" ? "Juegos" : "Usuarios"}
            </button>
          ))}
        </div>

        {/* Barra de búsqueda: Enter o botón lanza la búsqueda */}
        <div className="flex gap-3 mb-10">
          <input
            type="text"
            placeholder={tab === "juegos" ? "Busca un juego..." : "Busca un usuario..."}
            className="flex-1 bg-zinc-900 border border-white/5 px-5 py-3 rounded-2xl outline-none focus:border-green-500/50 text-white"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && buscar()}
          />
          <button
            onClick={buscar}
            disabled={cargando}
            className="bg-green-500 text-black px-8 py-3 rounded-2xl font-bold hover:bg-green-400 disabled:opacity-60"
          >
            {cargando ? "..." : "Buscar"}
          </button>
        </div>

        {/* Resultados de juegos: cuadrícula de portadas clicables */}
        {tab === "juegos" && juegos.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
            {juegos.map((j) => (
              <div
                key={j.id}
                className="bg-zinc-900 rounded-2xl overflow-hidden border border-white/5 hover:border-green-500/40 transition-all cursor-pointer group"
                onClick={() => router.push(`/juego/${j.id}`)}
              >
                <img
                  src={j.cover?.url?.replace("t_thumb", "t_cover_big") || "https://via.placeholder.com/300x400"}
                  alt={j.name}
                  className="w-full h-52 object-cover group-hover:opacity-90 transition-opacity"
                />
                <div className="p-2">
                  <p className="text-xs font-bold truncate">{j.name}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Resultados de usuarios: lista con avatar, nombre y botón de seguir */}
        {tab === "usuarios" && usuarios.length > 0 && (
          <div className="flex flex-col gap-3">
            {usuarios.map((u) => (
              <div
                key={u.id}
                className="flex items-center gap-4 bg-zinc-900 border border-white/5 rounded-2xl px-5 py-4"
              >
                {/* Avatar: foto de perfil o inicial del nombre */}
                <div className="w-12 h-12 rounded-full bg-zinc-800 border border-white/10 overflow-hidden flex items-center justify-center flex-shrink-0">
                  {u.foto_perfil ? (
                    <img src={u.foto_perfil} alt={u.username} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-lg font-black text-green-500">
                      {u.username?.[0]?.toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">@{u.username}</p>
                </div>
                {/* Botón de seguir: solo visible si hay sesión y no es el propio usuario */}
                {usuario && usuario.id !== u.id && (
                  <button
                    onClick={() => alternarSeguir(u.id)}
                    className={`px-5 py-2 rounded-xl font-bold text-sm transition-all ${
                      siguiendo.has(u.id)
                        ? "bg-zinc-700 text-zinc-300 hover:bg-red-500/20 hover:text-red-400"
                        : "bg-green-500 text-black hover:bg-green-400"
                    }`}
                  >
                    {siguiendo.has(u.id) ? "Siguiendo" : "Seguir"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Mensajes de estado: sin resultados o instrucciones iniciales */}
        {!cargando && busqueda && juegos.length === 0 && usuarios.length === 0 && (
          <p className="text-zinc-500 text-center mt-10">No se encontraron resultados.</p>
        )}
        {!busqueda && (
          <p className="text-zinc-600 text-center mt-10">
            {tab === "juegos" ? "Escribe el nombre de un juego y pulsa Buscar." : "Escribe el nombre de un usuario y pulsa Buscar."}
          </p>
        )}
      </main>
      {/* LoginModal escucha el evento global de login para actualizar el estado del usuario */}
      <LoginModal onLogin={(u) => setUsuario(u)} />
    </div>
  );
}
