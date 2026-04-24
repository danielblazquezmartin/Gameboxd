"use client";
import { useState, useEffect } from "react";

export default function Home() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<any>(null);
  const [busqueda, setBusqueda] = useState("");
  const [resultados, setResultados] = useState([]);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) setUser(JSON.parse(saved));
  }, []);

  const handleAuth = async (type: "login" | "registro") => {
    try {
      const res = await fetch(`http://localhost:8000/api/auth/${type}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        localStorage.setItem("user", JSON.stringify(data.user));
        alert("¡Éxito!");
      } else {
        alert(data.detail || "Error");
      }
    } catch (e) { alert("Error de conexión"); }
  };

  const buscar = async () => {
    if (!busqueda) return;
    setCargando(true);
    // LLAMADA AL 8000
    const res = await fetch(`http://localhost:8000/api/buscar/${busqueda}`);
    const data = await res.json();
    setResultados(Array.isArray(data) ? data : []);
    setCargando(false);
  };

  const guardar = async (game: any) => {
    if (!user) return alert("Loguéate");
    const res = await fetch("http://localhost:8000/api/favoritos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        name: game.name, 
        image_url: game.cover?.url || "", 
        user_id: user.id 
      }),
    });
    if (res.ok) alert("¡Guardado!");
  };

  return (
    <div className="p-10 bg-black min-h-screen text-white">
      <nav className="flex justify-between mb-10 bg-zinc-900 p-5 rounded-2xl border border-white/5 text-black">
        <h1 className="font-bold text-xl text-green-500">GAMEBOXD</h1>
        {user ? (
          <div className="text-white">{user.email} <button onClick={() => {setUser(null); localStorage.clear();}} className="text-red-500 ml-4">Salir</button></div>
        ) : (
          <div className="flex gap-2">
            <input placeholder="Email" onChange={e => setEmail(e.target.value)} className="p-2 rounded" />
            <input type="password" placeholder="Pass" onChange={e => setPassword(e.target.value)} className="p-2 rounded" />
            <button onClick={() => handleAuth("login")} className="bg-green-500 px-4 rounded font-bold">Entrar</button>
            <button onClick={() => handleAuth("registro")} className="bg-white px-4 rounded font-bold">Unirse</button>
          </div>
        )}
      </nav>

      <div className="flex gap-2 mb-10 max-w-xl mx-auto text-white">
        <input 
          className="bg-zinc-800 p-4 flex-1 rounded-xl outline-none" 
          placeholder="Busca un juego..." 
          onChange={e => setBusqueda(e.target.value)} 
          onKeyDown={e => e.key === 'Enter' && buscar()}
        />
        <button onClick={buscar} className="bg-green-500 text-black px-6 rounded-xl font-bold">
          {cargando ? "..." : "Buscar"}
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {resultados.map((j: any) => (
          <div key={j.id} className="bg-zinc-900 p-4 rounded-xl">
            <img src={j.cover?.url?.replace('t_thumb', 't_cover_big')} className="w-full h-48 object-cover rounded-lg mb-4" />
            <h2 className="font-bold truncate text-sm">{j.name}</h2>
            <button onClick={() => guardar(j)} className="w-full bg-white text-black mt-4 py-2 rounded-lg font-bold text-xs">+ Añadir</button>
          </div>
        ))}
      </div>
    </div>
  );
}