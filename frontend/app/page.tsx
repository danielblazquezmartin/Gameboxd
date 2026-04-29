"use client";
import { useState, useEffect } from "react";
import Navbar from "@/componentes/BarNav/BarNav";
import PestanaResena from "@/componentes/pestanaResena/pestanaResena";
import PendienteBtn from "@/componentes/pendientes/pendientes";
import ListasModal from "@/componentes/listas/listas";
import "./visualPrin/paginaPrin.css";
import "./globals.css";

export default function page() {
  const [user, setUser] = useState<any>(null);
  const [isLogin, setIsLogin] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState<any[]>([]);
  const [populares, setPopulares] = useState<any[]>([]);
  const [buscandoGames, setBuscandoGames] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [juegoSeleccionado, setJuegoSeleccionado] = useState<any>(null);

  // ===== PENDIENTES =====
  const [pendientesIds, setPendientesIds] = useState<Set<string>>(new Set());

  // ===== LISTAS =====
  const [addToListaOpen, setAddToListaOpen] = useState(false);
  const [addToListaGame, setAddToListaGame] = useState<any>(null);

  // ===== LOGIN MODAL / TOAST =====
  const [loginOpen, setLoginOpen] = useState(false);
  const [sinSesion, setSinSesion] = useState(false);

  const requiereLogin = () => {
    setSinSesion(true);
    setTimeout(() => setSinSesion(false), 3000);
  };

  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) {
      const parsedUser = JSON.parse(saved);
      setUser(parsedUser);
      cargarPendientes(parsedUser.id);
    }
    cargarPopulares();
    const handler = () => setLoginOpen(true);
    window.addEventListener("openLogin", handler);
    return () => window.removeEventListener("openLogin", handler);
  }, []);

  const cargarPendientes = async (userId: string) => {
    try {
      const res = await fetch(`http://localhost:4000/api/pendientes/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setPendientesIds(new Set(data.map((p: any) => String(p.igdb_id))));
      }
    } catch (e) {
      console.error("Error cargando pendientes");
    }
  };

  const handlePendienteToggled = (igdbId: string, nowPendiente: boolean) => {
    setPendientesIds((prev) => {
      const next = new Set(prev);
      nowPendiente ? next.add(igdbId) : next.delete(igdbId);
      return next;
    });
  };

  const abrirAddToLista = (juego: any, esBuscador: boolean) => {
    if (!user) { requiereLogin(); return; }
    setAddToListaGame({ ...juego, _esBuscador: esBuscador });
    setAddToListaOpen(true);
  };

  const cargarPopulares = async () => {
    try {
      const res = await fetch("http://localhost:4000/api/populares");
      const data = await res.json();
      setPopulares(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Error cargando populares");
    }
  };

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
      setLoginOpen(false);
      window.dispatchEvent(new CustomEvent("userChanged"));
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
      const res = await fetch(`http://localhost:4000/api/buscar/${busqueda}`);
      const data = await res.json();
      setResultados(Array.isArray(data) ? data : []);
    } catch (e) {
      setResultados([]);
    } finally {
      setBuscandoGames(false);
    }
  };

  const abrirModal = (juego: any, esDelBuscador: boolean = true) => {
    if (!user) { requiereLogin(); return; }
    setJuegoSeleccionado({
      id: juego.id,
      name: juego.name,
      cover: esDelBuscador
        ? juego.cover?.url?.replace("t_thumb", "t_cover_big")
        : juego.box_art_url?.replace("{width}", "300").replace("{height}", "400"),
    });
    setModalOpen(true);
  };

  const guardarJuego = async (juego: any) => {
    if (!user) { requiereLogin(); return; }
    try {
      const res = await fetch("http://localhost:4000/api/favoritos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario_id: user.id,
          titulo: juego.name,
          igdb_id: juego.id,
          cover_url: juego.cover?.url?.replace("t_thumb", "t_cover_big"),
        }),
      });
      if (res.ok) alert("¡Juego añadido a tu colección local!");
    } catch {
      alert("Error al guardar");
    }
  };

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

          {/* ── Buscador ── */}
          <section className="mb-12">
            <div className="flex gap-4 max-w-2xl mx-auto bg-zinc-900 p-2 rounded-3xl border border-white/5">
              <input
                type="text"
                placeholder="Busca un juego..."
                className="flex-1 bg-transparent px-4 outline-none text-white"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && buscarJuegos()}
              />
              <button
                onClick={buscarJuegos}
                className="bg-green-500 text-black px-8 py-3 rounded-2xl font-bold hover:bg-green-400"
              >
                {buscandoGames ? "..." : "Buscar"}
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-6 mt-12">
              {resultados.map((juego: any) => (
                <div
                  key={juego.id}
                  className="group relative bg-zinc-900 rounded-2xl overflow-hidden border border-white/5 hover:border-green-500/50 transition-all cursor-pointer"
                >
                  <img
                    src={juego.cover?.url?.replace("t_thumb", "t_cover_big") || "https://via.placeholder.com/300x400"}
                    alt={juego.name}
                    className="w-full h-56 object-cover"
                    onClick={() => abrirModal(juego, true)}
                  />
                  <div className="p-3">
                    <p className="text-xs font-bold truncate">{juego.name}</p>
                    <button
                      onClick={() => guardarJuego(juego)}
                      className="mt-2 w-full text-[10px] bg-white/10 hover:bg-green-500 hover:text-black py-2 rounded-lg transition-colors font-bold"
                    >
                      + AÑADIR
                    </button>
                    <PendienteBtn
                      user={user}
                      juego={juego}
                      esBuscador={true}
                      isPendiente={pendientesIds.has(String(juego.id))}
                      onToggled={handlePendienteToggled}
                      onNeedLogin={requiereLogin}
                    />
                    <button
                      onClick={() => abrirAddToLista(juego, true)}
                      className="mt-1 w-full text-[10px] py-2 rounded-lg transition-colors font-bold bg-white/5 text-zinc-400 hover:bg-purple-500/20 hover:text-purple-300"
                    >
                      ＋ Lista
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <hr className="border-white/5 mb-12" />

          {/* ── Top 20 Twitch ── */}
          <section className="pb-20">
            <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
              <span className="w-2 h-8 bg-purple-500 rounded-full"></span>
              Top 20 en Twitch
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
              {populares.map((juego: any, index: number) => (
                <div
                  key={juego.id}
                  className="relative bg-zinc-900 rounded-2xl overflow-hidden border border-white/5 hover:border-purple-500/50 transition-all"
                >
                  <img
                    src={juego.box_art_url?.replace("{width}", "300").replace("{height}", "400")}
                    alt={juego.name}
                    className="w-full h-56 object-cover opacity-80 hover:opacity-100 transition-all cursor-pointer"
                    onClick={() => abrirModal(juego, false)}
                  />
                  <div className="absolute top-2 left-2 bg-purple-500 text-black text-[10px] font-black px-2 py-1 rounded-lg">
                    #{index + 1}
                  </div>
                  <div className="p-3">
                    <p className="text-xs font-bold truncate">{juego.name}</p>
                    <PendienteBtn
                      user={user}
                      juego={juego}
                      esBuscador={false}
                      isPendiente={pendientesIds.has(String(juego.id))}
                      onToggled={handlePendienteToggled}
                      onNeedLogin={requiereLogin}
                    />
                    <button
                      onClick={() => abrirAddToLista(juego, false)}
                      className="mt-1 w-full text-[10px] py-2 rounded-lg transition-colors font-bold bg-white/5 text-zinc-400 hover:bg-purple-500/20 hover:text-purple-300"
                    >
                      ＋ Lista
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

        </div>
      </main>

      {/* ── Login Modal ── */}
      {loginOpen && !user && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center"
          onClick={() => setLoginOpen(false)}
        >
          <div
            className="w-full max-w-[400px] bg-zinc-900 border border-white/10 p-8 rounded-[2.5rem] shadow-2xl mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center mb-10">
              <h1 className="text-3xl font-extrabold">
                {isLogin ? "Bienvenido" : "Crea tu cuenta"}
              </h1>
            </div>
            <div className="space-y-4">
              {!isLogin && (
                <input
                  type="text"
                  placeholder="Alias"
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
        </div>
      )}

      {/* ── Toast sin sesión ── */}
      {sinSesion && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-zinc-900 border border-red-500/40 text-red-400 px-6 py-3 rounded-2xl font-bold text-sm z-50 shadow-xl pointer-events-none">
          Por favor, inicia sesión.
        </div>
      )}

      {/* Modal de Reseña */}
      {juegoSeleccionado && user && (
        <PestanaResena
          gameId={String(juegoSeleccionado.id)}
          gameTitle={juegoSeleccionado.name}
          gameCover={juegoSeleccionado.cover}
          usuarioId={String(user.id)}
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          onSubmit={cargarPopulares}
        />
      )}

      {/* Modal Añadir a Lista */}
      <ListasModal
        user={user}
        game={addToListaGame}
        isOpen={addToListaOpen}
        onClose={() => setAddToListaOpen(false)}
      />

    </div>
  );
}
