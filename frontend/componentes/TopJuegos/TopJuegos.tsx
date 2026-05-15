// Grid del Top 20 de juegos más vistos en Twitch + panel de filtros por género.
// Los juegos populares pueden venir de Twitch (con box_art_url) o de IGDB (con cover.url).
// Si el juego tiene igdb_id directo se navega a él; si no, se consulta la API Python para resolverlo.
"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Filtros from "@/componentes/filtros/Filtros";
import { normalizarPortada } from "@/lib/api";
import "./TopJuegos.css";

export default function TopJuegos() {
  const router = useRouter();
  const [populares, setPopulares] = useState<any[]>([]);
  const [filtroActivo, setFiltroActivo] = useState<string | null>(null);
  const [juegosFiltrados, setJuegosFiltrados] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/populares")
      .then((r) => r.json())
      .then((d) => setPopulares(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  const abrirDetalle = async (juego: any) => {
    if (juego.igdb_id) {
      router.push(`/juego/${juego.igdb_id}`);
      return;
    }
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

  const lista = filtroActivo ? juegosFiltrados : populares;

  return (
    <section className="seccion-top">

      {/* ── Columna izquierda: título y cuadrícula de portadas ── */}
      <div className="juegos-top">
        <h3 className="titulo-top">
          <span className="acento-top" />
          {/* Muestra el nombre del género activo o "Top 20" si no hay filtro */}
          {filtroActivo ? filtroActivo : "Top 20"}
        </h3>

        {/* ── Cuadrícula de tarjetas de juego ── */}
        <div className="cuadricula-top">
          {lista.map((juego: any, index: number) => (
            <div
              key={juego.id}
              className="tarjeta-top"
              onClick={() => abrirDetalle(juego)}
            >
              {/* Portada: usa box_art_url de Twitch o cover.url de IGDB según el origen */}
              <img
                src={
                  juego.box_art_url
                    ? juego.box_art_url.replace("{width}", "300").replace("{height}", "400")
                    : (normalizarPortada(juego.cover?.url) || "https://via.placeholder.com/300x400")
                }
                alt={juego.name}
                className="portada-top"
              />
              {/* Insignia #N solo visible sin filtro activo */}
              {!filtroActivo && (
                <div className="insignia-posicion">#{index + 1}</div>
              )}
              <div className="pie-tarjeta">
                <p className="nombre-juego-top">{juego.name}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Columna derecha: panel de filtros por género ── */}
      <div className="filtros-top">
        <Filtros
          filtroActivo={filtroActivo}
          onFiltrar={(juegos, genero) => { setJuegosFiltrados(juegos); setFiltroActivo(genero); }}
          onLimpiar={() => { setFiltroActivo(null); setJuegosFiltrados([]); }}
        />
      </div>

    </section>
  );
}
