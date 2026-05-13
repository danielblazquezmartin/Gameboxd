// Buscador principal de la página de inicio.
// Busca en paralelo juegos (IGDB) y usuarios por nombre.
// Muestra pestañas para alternar entre resultados; la pestaña activa se elige según qué tipo tuvo más resultados.
// Si el juego viene del top de Twitch (box_art_url), resuelve el igdb_id antes de navegar.
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { normalizarPortada } from "@/lib/api";
import { aviso } from "@/lib/aviso";

type TipoBusqueda = "videojuegos" | "usuarios";

interface Props {
  user: any;
}

export default function Buscador({ user }: Props) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [hasBuscado, setHasBuscado] = useState(false);
  const [pestana, setPestana] = useState<TipoBusqueda>("videojuegos");
  const [resultadosJuegos, setResultadosJuegos] = useState<any[]>([]);
  const [resultadosUsuarios, setResultadosUsuarios] = useState<any[]>([]);
  const [siguiendoBusqueda, setSiguiendoSearch] = useState<Set<number>>(new Set());

  const abrirDetalle = async (juego: any) => {
    if (juego.box_art_url) {
      try {
        const res = await fetch(`/api/igdb-find/${encodeURIComponent(juego.name)}`);
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const nameLower = juego.name.toLowerCase();
          const exactMatch = data.find((g: any) => g.name?.toLowerCase() === nameLower);
          router.push(`/juego/${(exactMatch || data[0]).id}`);
          return;
        }
      } catch {}
    }
    router.push(`/juego/${juego.id}`);
  };

  const buscarTodo = async () => {
    if (!busqueda.trim()) return;
    setBuscando(true);
    setHasBuscado(true);
    setResultadosJuegos([]);
    setResultadosUsuarios([]);
    try {
      const [resJuegos, resUsuarios] = await Promise.all([
        fetch(`/api/buscar/${encodeURIComponent(busqueda.trim())}`),
        fetch(`/api/usuarios/buscar?q=${encodeURIComponent(busqueda.trim())}`),
      ]);
      const juegos = await resJuegos.json();
      const usuarios = await resUsuarios.json();
      const listaJuegos = Array.isArray(juegos) ? juegos : [];
      const listaUsuarios = Array.isArray(usuarios) ? usuarios : [];
      setResultadosJuegos(listaJuegos);
      setResultadosUsuarios(listaUsuarios);
      if (listaJuegos.length > 0) setPestana("videojuegos");
      else if (listaUsuarios.length > 0) setPestana("usuarios");
      if (user && listaUsuarios.length > 0) {
        const checks = await Promise.all(
          listaUsuarios.map((u: any) =>
            fetch(`/api/seguir/${user.id}/${u.id}`)
              .then((r) => r.json())
              .then((d) => (d.siguiendo ? u.id : null))
              .catch(() => null)
          )
        );
        setSiguiendoSearch(new Set(checks.filter(Boolean)));
      }
    } catch {
      setResultadosJuegos([]);
      setResultadosUsuarios([]);
    } finally {
      setBuscando(false);
    }
  };

  const alternarSeguir = async (idDestino: number) => {
    if (!user) { aviso("Por favor, inicia sesión.", "error"); return; }
    const yaSigue = siguiendoBusqueda.has(idDestino);
    setSiguiendoSearch((prev) => {
      const next = new Set(prev);
      yaSigue ? next.delete(idDestino) : next.add(idDestino);
      return next;
    });
    try {
      if (yaSigue) {
        await fetch(`/api/seguir/${user.id}/${idDestino}`, { method: "DELETE" });
      } else {
        await fetch("/api/seguir", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seguidor_id: user.id, seguido_id: idDestino }),
        });
      }
    } catch {
      setSiguiendoSearch((prev) => {
        const next = new Set(prev);
        yaSigue ? next.add(idDestino) : next.delete(idDestino);
        return next;
      });
    }
  };

  return (
    <section className="mb-6 md:mb-12">
      <div className="flex gap-2 max-w-2xl mx-auto bg-zinc-900 p-2 rounded-2xl border border-white/5">
        <input
          type="text"
          placeholder="Busca un juego o usuario..."
          className="flex-1 bg-transparent px-3 outline-none text-white text-sm md:text-base min-w-0"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && buscarTodo()}
        />
        <button
          onClick={buscarTodo}
          disabled={buscando}
          className="bg-green-500 text-black px-4 md:px-8 py-2 md:py-3 rounded-xl font-bold text-sm hover:bg-green-400 disabled:opacity-60 flex-shrink-0"
        >
          {buscando ? "..." : "Buscar"}
        </button>
      </div>

      {hasBuscado && (
        <div className="flex gap-2 mt-6 max-w-2xl mx-auto">
          {(["videojuegos", "usuarios"] as TipoBusqueda[]).map((t) => (
            <button
              key={t}
              onClick={() => setPestana(t)}
              className={`px-5 py-2 rounded-xl font-bold text-sm transition-all capitalize ${
                pestana === t
                  ? "bg-green-500 text-black"
                  : "bg-zinc-900 text-zinc-400 border border-white/5 hover:text-white"
              }`}
            >
              {t === "videojuegos" ? "Videojuegos" : "Usuarios"}
              <span className="ml-2 text-xs opacity-70">
                {t === "videojuegos" ? resultadosJuegos.length : resultadosUsuarios.length}
              </span>
            </button>
          ))}
        </div>
      )}

      {hasBuscado && pestana === "videojuegos" && (
        <div className="mt-8">
          {resultadosJuegos.length === 0 && !buscando ? (
            <p className="text-zinc-500 text-center">No se encontraron videojuegos.</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {resultadosJuegos.map((juego: any) => (
                <div
                  key={juego.id}
                  className="group bg-zinc-900 rounded-2xl overflow-hidden border border-white/5 hover:border-green-500/50 transition-all cursor-pointer"
                  onClick={() => abrirDetalle(juego)}
                >
                  <img
                    src={normalizarPortada(juego.cover?.url) || "https://via.placeholder.com/300x400"}
                    alt={juego.name}
                    className="w-full h-52 object-cover group-hover:opacity-90 transition-opacity"
                  />
                  <div className="p-2">
                    <p className="text-xs font-bold truncate">{juego.name}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {hasBuscado && pestana === "usuarios" && (
        <div className="mt-8 flex flex-col gap-3 max-w-2xl mx-auto">
          {resultadosUsuarios.length === 0 && !buscando ? (
            <p className="text-zinc-500 text-center">No se encontraron usuarios.</p>
          ) : (
            resultadosUsuarios.map((u: any) => (
              <div
                key={u.id}
                className="flex items-center gap-4 bg-zinc-900 border border-white/5 rounded-2xl px-5 py-4"
              >
                <div className="w-11 h-11 rounded-full bg-zinc-800 border border-white/10 overflow-hidden flex items-center justify-center flex-shrink-0">
                  {u.foto_perfil ? (
                    <img src={u.foto_perfil} alt={u.username} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-base font-black text-green-500">
                      {u.username?.[0]?.toUpperCase()}
                    </span>
                  )}
                </div>
                <p
                  className="flex-1 font-bold text-sm truncate cursor-pointer hover:text-green-400"
                  onClick={() => router.push(`/usuario/${u.id}`)}
                >
                  @{u.username}
                </p>
                {user && user.id !== u.id && (
                  <button
                    onClick={() => alternarSeguir(u.id)}
                    className={`px-5 py-2 rounded-xl font-bold text-sm transition-all ${
                      siguiendoBusqueda.has(u.id)
                        ? "bg-zinc-700 text-zinc-300 hover:bg-red-500/20 hover:text-red-400"
                        : "bg-green-500 text-black hover:bg-green-400"
                    }`}
                  >
                    {siguiendoBusqueda.has(u.id) ? "Siguiendo" : "Seguir"}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {hasBuscado && (
        <div className="mt-8 flex justify-center">
          <button
            onClick={() => { setHasBuscado(false); setBusqueda(""); setResultadosJuegos([]); setResultadosUsuarios([]); }}
            className="px-8 py-3 rounded-2xl font-bold bg-zinc-800 text-zinc-300 border border-white/10 hover:bg-zinc-700 transition-all"
          >
            Aceptar
          </button>
        </div>
      )}

    </section>
  );
}
