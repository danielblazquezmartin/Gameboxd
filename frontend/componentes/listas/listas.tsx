"use client";
import { useState, useEffect } from "react";
import { aviso } from "@/lib/aviso";
import "./listas.css";

interface ListasModalProps {
  user: any;
  game: any | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function ListasModal({ user, game, isOpen, onClose }: ListasModalProps) {
  const [listasUsuario, setListasUsuario] = useState<any[]>([]);
  const [listasConJuego, setListasConJuego] = useState<Set<string>>(new Set());
  const [toggleandoLista, setToggleandoLista] = useState<Set<string>>(new Set());
  const [crearListaOpen, setCrearListaOpen] = useState(false);
  const [nuevaListaNombre, setNuevaListaNombre] = useState("");
  const [creandoLista, setCreandoLista] = useState(false);

  useEffect(() => {
    if (isOpen && game && user) {
      setCrearListaOpen(false);
      setNuevaListaNombre("");
      cargarDatos();
    }
  }, [isOpen, game?.id]);

  const cargarDatos = async () => {
    const igdbId = String(game.id);
    try {
      const [resListas, resContiene] = await Promise.all([
        fetch(`http://localhost:4000/api/listas/usuario/${user.id}`),
        fetch(`http://localhost:4000/api/listas/usuario/${user.id}/contiene/${igdbId}`),
      ]);
      if (resListas.ok) setListasUsuario(await resListas.json());
      if (resContiene.ok) setListasConJuego(new Set(await resContiene.json()));
    } catch (e) {
      console.error("Error cargando listas");
    }
  };

  const getCoverUrl = () => {
    if (!game) return "";
    return game._esBuscador
      ? game.cover?.url?.replace("t_thumb", "t_cover_big") || ""
      : game.box_art_url?.replace("{width}", "300").replace("{height}", "400") || "";
  };

  const toggleEnLista = async (listaId: string) => {
    if (!game || !user) return;
    const igdbId = String(game.id);
    const yaEsta = listasConJuego.has(listaId);

    setListasConJuego((prev) => {
      const next = new Set(prev);
      yaEsta ? next.delete(listaId) : next.add(listaId);
      return next;
    });
    setToggleandoLista((prev) => new Set([...prev, listaId]));

    try {
      const url = yaEsta
        ? `http://localhost:4000/api/listas/${listaId}/juegos/${igdbId}`
        : `http://localhost:4000/api/listas/${listaId}/juegos`;
      const res = await fetch(url, {
        method: yaEsta ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: yaEsta ? undefined : JSON.stringify({
          igdb_id: igdbId,
          titulo: game.name,
          cover_url: getCoverUrl(),
        }),
      });
      if (!res.ok) throw new Error();
      setListasUsuario((prev) => prev.map((l) =>
        String(l.id) === listaId
          ? { ...l, juegos_count: Math.max(0, (l.juegos_count || 0) + (yaEsta ? -1 : 1)) }
          : l
      ));
    } catch {
      setListasConJuego((prev) => {
        const next = new Set(prev);
        yaEsta ? next.add(listaId) : next.delete(listaId);
        return next;
      });
    } finally {
      setToggleandoLista((prev) => {
        const next = new Set(prev);
        next.delete(listaId);
        return next;
      });
    }
  };

  const crearLista = async () => {
    if (!nuevaListaNombre.trim() || !user) return;
    setCreandoLista(true);
    try {
      const res = await fetch("http://localhost:4000/api/listas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario_id: user.id, nombre: nuevaListaNombre.trim(), descripcion: "" }),
      });
      if (!res.ok) throw new Error("Error al crear lista");
      const data = await res.json();
      const nuevaLista = { id: data.id, nombre: nuevaListaNombre.trim(), descripcion: "", juegos_count: 0 };
      setListasUsuario((prev) => [nuevaLista, ...prev]);
      setNuevaListaNombre("");
      setCrearListaOpen(false);
      await toggleEnLista(String(data.id));
    } catch (e: any) {
      aviso(e.message || "Error al crear lista", "error");
    } finally {
      setCreandoLista(false);
    }
  };

  if (!isOpen || !game) return null;

  const coverSrc = getCoverUrl();

  return (
    <div className="listas-overlay" onClick={onClose}>
      <div className="listas-modal" onClick={(e) => e.stopPropagation()}>

        <div className="listas-header">
          {coverSrc && (
            <img src={coverSrc} alt={game.name} className="listas-cover" />
          )}
          <div className="listas-header-info">
            <p className="listas-label">Añadir a lista</p>
            <p className="listas-game-name">{game.name}</p>
          </div>
          <button onClick={onClose} className="listas-close">✕</button>
        </div>

        <div className="listas-scroll">
          {listasUsuario.length === 0 && !crearListaOpen && (
            <p className="listas-empty">No tienes listas todavía</p>
          )}
          {listasUsuario.map((lista) => {
            const listaId = String(lista.id);
            const marcada = listasConJuego.has(listaId);
            const toggling = toggleandoLista.has(listaId);
            return (
              <button
                key={lista.id}
                onClick={() => toggleEnLista(listaId)}
                disabled={toggling}
                className="listas-row"
              >
                <span className={`listas-checkbox ${marcada ? "listas-checkbox--on" : ""}`}>
                  {marcada && <span className="listas-check">✓</span>}
                </span>
                <span className="listas-nombre">{lista.nombre}</span>
                <span className="listas-count">
                  {lista.juegos_count ?? 0} {lista.juegos_count === 1 ? "juego" : "juegos"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="listas-footer">
          {!crearListaOpen && (
            <button onClick={onClose} className="listas-btn-confirmar">
              Confirmar
            </button>
          )}
          {crearListaOpen ? (
            <div className="listas-create-form">
              <input
                type="text"
                placeholder="Nombre de la lista"
                value={nuevaListaNombre}
                onChange={(e) => setNuevaListaNombre(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && crearLista()}
                autoFocus
                className="listas-input"
              />
              <div className="listas-create-actions">
                <button
                  onClick={crearLista}
                  disabled={creandoLista || !nuevaListaNombre.trim()}
                  className="listas-btn-crear"
                >
                  {creandoLista ? "Creando..." : "Crear lista"}
                </button>
                <button
                  onClick={() => { setCrearListaOpen(false); setNuevaListaNombre(""); }}
                  className="listas-btn-cancelar"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setCrearListaOpen(true)} className="listas-nueva">
              <span>＋</span> Nueva lista
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
