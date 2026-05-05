"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type SearchTab = "videojuegos" | "usuarios";

interface Props {
  user: any;
}

export default function Buscador({ user }: Props) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [buscandoGames, setBuscandoGames] = useState(false);
  const [hasBuscado, setHasBuscado] = useState(false);
  const [searchTab, setSearchTab] = useState<SearchTab>("videojuegos");
  const [resultadosJuegos, setResultadosJuegos] = useState<any[]>([]);
  const [resultadosUsuarios, setResultadosUsuarios] = useState<any[]>([]);
  const [siguiendoSearch, setSiguiendoSearch] = useState<Set<number>>(new Set());
  const [sinSesion, setSinSesion] = useState(false);

  const requiereLogin = () => {
    setSinSesion(true);
    setTimeout(() => setSinSesion(false), 3000);
  };

  const abrirDetalle = async (juego: any) => {
    if (juego.box_art_url) {
      try {
        const res = await fetch(`http://localhost:4000/api/igdb-find/${encodeURIComponent(juego.name)}`);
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
    setBuscandoGames(true);
    setHasBuscado(true);
    setResultadosJuegos([]);
    setResultadosUsuarios([]);
    try {
      const [gamesRes, usersRes] = await Promise.all([
        fetch(`http://localhost:4000/api/buscar/${encodeURIComponent(busqueda.trim())}`),
        fetch(`http://localhost:4000/api/usuarios/buscar?q=${encodeURIComponent(busqueda.trim())}`),
      ]);
      const games = await gamesRes.json();
      const users = await usersRes.json();
      const listaJuegos = Array.isArray(games) ? games : [];
      const listaUsuarios = Array.isArray(users) ? users : [];
      setResultadosJuegos(listaJuegos);
      setResultadosUsuarios(listaUsuarios);
      if (listaJuegos.length > 0) setSearchTab("videojuegos");
      else if (listaUsuarios.length > 0) setSearchTab("usuarios");
      if (user && listaUsuarios.length > 0) {
        const checks = await Promise.all(
          listaUsuarios.map((u: any) =>
            fetch(`http://localhost:4000/api/seguir/${user.id}/${u.id}`)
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
      setBuscandoGames(false);
    }
  };

  const toggleSeguir = async (targetId: number) => {
    if (!user) { requiereLogin(); return; }
    const yaSigue = siguiendoSearch.has(targetId);
    setSiguiendoSearch((prev) => {
      const next = new Set(prev);
      yaSigue ? next.delete(targetId) : next.add(targetId);
      return next;
    });
    try {
      if (yaSigue) {
        await fetch(`http://localhost:4000/api/seguir/${user.id}/${targetId}`, { method: "DELETE" });
      } else {
        await fetch("http://localhost:4000/api/seguir", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seguidor_id: user.id, seguido_id: targetId }),
        });
      }
    } catch {
      setSiguiendoSearch((prev) => {
        const next = new Set(prev);
        yaSigue ? next.add(targetId) : next.delete(targetId);
        return next;
      });
    }
  };

  return (
    <section className="mb-12">
      <div className="flex gap-4 max-w-2xl mx-auto bg-zinc-900 p-2 rounded-3xl border border-white/5">
        <input
          type="text"
          placeholder="Busca un juego o usuario..."
          className="flex-1 bg-transparent px-4 outline-none text-white"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && buscarTodo()}
        />
        <button
          onClick={buscarTodo}
          disabled={buscandoGames}
          className="bg-green-500 text-black px-8 py-3 rounded-2xl font-bold hover:bg-green-400 disabled:opacity-60"
        >
          {buscandoGames ? "..." : "Buscar"}
        </button>
      </div>

      {hasBuscado && (
        <div className="flex gap-2 mt-6 max-w-2xl mx-auto">
          {(["videojuegos", "usuarios"] as SearchTab[]).map((t) => (
            <button
              key={t}
              onClick={() => setSearchTab(t)}
              className={`px-5 py-2 rounded-xl font-bold text-sm transition-all capitalize ${
                searchTab === t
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

      {hasBuscado && searchTab === "videojuegos" && (
        <div className="mt-8">
          {resultadosJuegos.length === 0 && !buscandoGames ? (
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
                    src={juego.cover?.url?.replace("t_thumb", "t_cover_big") || "https://via.placeholder.com/300x400"}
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

      {hasBuscado && searchTab === "usuarios" && (
        <div className="mt-8 flex flex-col gap-3 max-w-2xl mx-auto">
          {resultadosUsuarios.length === 0 && !buscandoGames ? (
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
                    onClick={() => toggleSeguir(u.id)}
                    className={`px-5 py-2 rounded-xl font-bold text-sm transition-all ${
                      siguiendoSearch.has(u.id)
                        ? "bg-zinc-700 text-zinc-300 hover:bg-red-500/20 hover:text-red-400"
                        : "bg-green-500 text-black hover:bg-green-400"
                    }`}
                  >
                    {siguiendoSearch.has(u.id) ? "Siguiendo" : "Seguir"}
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

      {sinSesion && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-zinc-900 border border-red-500/40 text-red-400 px-6 py-3 rounded-2xl font-bold text-sm z-50 shadow-xl pointer-events-none">
          Por favor, inicia sesión.
        </div>
      )}
    </section>
  );
}
