"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Filtros from "@/componentes/filtros/Filtros";

export default function TopJuegos() {
  const router = useRouter();
  const [populares, setPopulares] = useState<any[]>([]);
  const [filtroActivo, setFiltroActivo] = useState<string | null>(null);
  const [juegosFiltrados, setJuegosFiltrados] = useState<any[]>([]);

  useEffect(() => {
    fetch("http://localhost:4000/api/populares")
      .then((r) => r.json())
      .then((d) => setPopulares(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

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

  const lista = filtroActivo ? juegosFiltrados : populares;

  return (
    <section className="pb-20 flex gap-6 items-start">
      <div className="flex-1 min-w-0">
        <h3 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <span className="w-2 h-8 bg-purple-500 rounded-full"></span>
          {filtroActivo ? filtroActivo : "Top 20 en Twitch"}
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {lista.map((juego: any, index: number) => (
            <div
              key={juego.id}
              className="relative bg-zinc-900 rounded-2xl overflow-hidden border border-white/5 hover:border-purple-500/50 transition-all cursor-pointer group"
              onClick={() => abrirDetalle(juego)}
            >
              <img
                src={
                  filtroActivo
                    ? (juego.cover?.url?.replace("t_thumb", "t_cover_big") || "https://via.placeholder.com/300x400")
                    : (juego.box_art_url?.replace("{width}", "300").replace("{height}", "400") || "https://via.placeholder.com/300x400")
                }
                alt={juego.name}
                className="w-full h-64 object-cover opacity-80 group-hover:opacity-100 transition-opacity"
              />
              {!filtroActivo && (
                <div className="absolute top-2 left-2 bg-purple-500 text-black text-[10px] font-black px-2 py-1 rounded-lg">
                  #{index + 1}
                </div>
              )}
              <div className="p-2">
                <p className="text-xs font-bold truncate">{juego.name}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Filtros
        filtroActivo={filtroActivo}
        onFiltrar={(juegos, genero) => { setJuegosFiltrados(juegos); setFiltroActivo(genero); }}
        onLimpiar={() => { setFiltroActivo(null); setJuegosFiltrados([]); }}
      />
    </section>
  );
}
