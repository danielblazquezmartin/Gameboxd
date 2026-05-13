// Panel de filtros por género/categoría para el Top de juegos.
// Al seleccionar un filtro llama a /api/juegos/genero/:id o /api/juegos/novedades
// y devuelve los resultados al padre vía onFiltrar(). Si se selecciona el mismo filtro activo, se limpia.
// El tipo puede ser 'genres' (ID de género IGDB) o 'themes' (ID de theme IGDB).
"use client";

import { useState } from "react";
import "./filtros.css";

const GENEROS = [
  { id: 0,  nombre: "Novedades",   tipo: "novedades" },
  { id: 1,  nombre: "Acción",      tipo: "themes"  }, // IGDB theme 1 = Action
  { id: 31, nombre: "Aventura",    tipo: "genres"  }, // IGDB genre 31 = Adventure
  { id: 12, nombre: "RPG",         tipo: "genres"  }, // IGDB genre 12 = Role-playing
  { id: 5,  nombre: "Shooter",     tipo: "genres"  }, // IGDB genre 5  = Shooter
  { id: 8,  nombre: "Plataformas", tipo: "genres"  }, // IGDB genre 8  = Platform
  { id: 9,  nombre: "Puzzle",      tipo: "genres"  }, // IGDB genre 9  = Puzzle
  { id: 15, nombre: "Estrategia",  tipo: "genres"  }, // IGDB genre 15 = Strategy
  { id: 14, nombre: "Deportes",    tipo: "genres"  }, // IGDB genre 14 = Sport
  { id: 10, nombre: "Carreras",    tipo: "genres"  }, // IGDB genre 10 = Racing
  { id: 4,  nombre: "Lucha",       tipo: "genres"  }, // IGDB genre 4  = Fighting
  { id: 13, nombre: "Simulación",  tipo: "genres"  }, // IGDB genre 13 = Simulator
  { id: 25, nombre: "Hack & Slash",tipo: "genres"  }, // IGDB genre 25 = Hack and slash
  { id: 32, nombre: "Indie",       tipo: "genres"  }, // IGDB genre 32 = Indie
  { id: 33, nombre: "Arcade",      tipo: "genres"  }, // IGDB genre 33 = Arcade
];

interface FiltrosProps {
  filtroActivo: string | null;
  onFiltrar: (juegos: any[], genero: string) => void;
  onLimpiar: () => void;
}

export default function Filtros({ filtroActivo, onFiltrar, onLimpiar }: FiltrosProps) {
  const [cargando, setCargando] = useState<number | null>(null);
  const [abierto, setAbierto] = useState(false);

  const filtrar = async (id: number, nombre: string, tipo: string) => {
    if (filtroActivo === nombre) { onLimpiar(); return; }
    setCargando(id);
    try {
      const url = tipo === "novedades" ? "/api/juegos/novedades" : `/api/juegos/genero/${id}?tipo=${tipo}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        onFiltrar(Array.isArray(data) ? data : [], nombre);
      }
    } catch {}
    finally { setCargando(null); }
  };

  return (
    <div className="filtros-panel">
      <button className="filtros-toggle" onClick={() => setAbierto((v) => !v)}>
        <span>Filtros{filtroActivo ? `: ${filtroActivo}` : ""}</span>
        <span className={`filtros-arrow ${abierto ? "filtros-arrow--open" : ""}`}>▾</span>
      </button>
      <div className={`filtros-list ${abierto ? "filtros-list--open" : ""}`}>
        {GENEROS.map((g) => (
          <button
            key={g.id}
            className={`filtro-btn ${filtroActivo === g.nombre ? "active" : ""}`}
            onClick={() => filtrar(g.id, g.nombre, g.tipo)}
            disabled={cargando !== null}
          >
            {cargando === g.id ? "..." : g.nombre}
          </button>
        ))}
      </div>
      {filtroActivo && (
        <button className="filtro-clear" onClick={onLimpiar}>
          × Quitar filtro
        </button>
      )}
    </div>
  );
}
