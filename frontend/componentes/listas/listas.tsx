// Modal para añadir o quitar un juego de las listas del usuario.
// Muestra todas las listas con un checkbox por cada una (marcado si el juego ya está en ella).
// Permite crear una lista nueva desde el mismo modal, que se añade al estado local al instante.
// game._esBuscador indica si la portada viene de IGDB (cover.url) o de Twitch (box_art_url).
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
  const [crearListaAbierto, setCrearListaAbierto] = useState(false);
  const [nuevaListaNombre, setNuevaListaNombre] = useState("");
  const [creandoLista, setCreandoLista] = useState(false);

  useEffect(() => {
    if (isOpen && game && user) {
      setCrearListaAbierto(false);
      setNuevaListaNombre("");
      cargarDatos();
    }
  }, [isOpen, game?.id]);

  const cargarDatos = async () => {
    const igdbId = String(game.id);
    try {
      const [resListas, resContiene] = await Promise.all([
        fetch(`/api/listas/usuario/${user.id}`),
        fetch(`/api/listas/usuario/${user.id}/contiene/${igdbId}`),
      ]);
      if (resListas.ok) setListasUsuario(await resListas.json());
      if (resContiene.ok) setListasConJuego(new Set(await resContiene.json()));
    } catch (e) {
      console.error("Error cargando listas", e);
    }
  };

  const obtenerPortada = () => {
    if (!game) return "";
    return game._esBuscador
      ? game.cover?.url?.replace("t_thumb", "t_cover_big") || ""
      : game.box_art_url?.replace("{width}", "300").replace("{height}", "400") || "";
  };

  const alternarEnLista = async (listaId: string) => {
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
        ? `/api/listas/${listaId}/juegos/${igdbId}`
        : `/api/listas/${listaId}/juegos`;
      const res = await fetch(url, {
        method: yaEsta ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: yaEsta ? undefined : JSON.stringify({
          igdb_id: igdbId,
          titulo: game.name,
          cover_url: obtenerPortada(),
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
      const res = await fetch("/api/listas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuario_id: user.id, nombre: nuevaListaNombre.trim(), descripcion: "" }),
      });
      if (!res.ok) throw new Error("Error al crear lista");
      const data = await res.json();
      const nuevaLista = { id: data.id, nombre: nuevaListaNombre.trim(), descripcion: "", juegos_count: 0 };
      setListasUsuario((prev) => [nuevaLista, ...prev]);
      setNuevaListaNombre("");
      setCrearListaAbierto(false);
      await alternarEnLista(String(data.id));
    } catch (e: any) {
      aviso(e.message || "Error al crear lista", "error");
    } finally {
      setCreandoLista(false);
    }
  };

  if (!isOpen || !game) return null;

  const coverSrc = obtenerPortada();

  return (
    <div className="fondo-listas" onClick={onClose}>

      {/* ── Tarjeta del modal; stopPropagation evita cerrar al clicar dentro ── */}
      <div className="modal-listas" onClick={(e) => e.stopPropagation()}>

        {/* ── Cabecera: miniatura del juego + nombre + botón cerrar ── */}
        <div className="cabecera-listas">
          {coverSrc && (
            <img src={coverSrc} alt={game.name} className="portada-lista" />
          )}
          <div className="info-cabecera">
            <p className="etiqueta-accion">Añadir a lista</p>
            <p className="nombre-juego-lista">{game.name}</p>
          </div>
          <button onClick={onClose} className="btn-cerrar-listas">✕</button>
        </div>

        {/* ── Cuerpo desplazable: filas con checkbox por cada lista del usuario ── */}
        <div className="cuerpo-listas">
          {listasUsuario.length === 0 && !crearListaAbierto && (
            <p className="mensaje-vacio">No tienes listas todavía</p>
          )}
          {listasUsuario.map((lista) => {
            const listaId = String(lista.id);
            const marcada = listasConJuego.has(listaId);
            const toggling = toggleandoLista.has(listaId);
            return (
              <button
                key={lista.id}
                onClick={() => alternarEnLista(listaId)}
                disabled={toggling}
                className="fila-lista"
              >
                {/* Casilla visual: verde con ✓ si el juego está en la lista */}
                <span className={`casilla-lista ${marcada ? "casilla-lista--marcada" : ""}`}>
                  {marcada && <span className="marca-lista">✓</span>}
                </span>
                <span className="listas-nombre">{lista.nombre}</span>
                <span className="contador-lista">
                  {lista.juegos_count ?? 0} {lista.juegos_count === 1 ? "juego" : "juegos"}
                </span>
              </button>
            );
          })}
        </div>

        {/* ── Pie: botón confirmar + sección de crear nueva lista ── */}
        <div className="pie-listas">
          {!crearListaAbierto && (
            <button onClick={onClose} className="listas-btn-confirmar">
              Confirmar
            </button>
          )}

          {/* Formulario de nueva lista (visible al pulsar "+ Nueva lista") */}
          {crearListaAbierto ? (
            <div className="formulario-crear-lista">
              <input
                type="text"
                placeholder="Nombre de la lista"
                value={nuevaListaNombre}
                onChange={(e) => setNuevaListaNombre(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && crearLista()}
                autoFocus
                className="campo-crear-lista"
              />
              <div className="acciones-crear-lista">
                <button
                  onClick={crearLista}
                  disabled={creandoLista || !nuevaListaNombre.trim()}
                  className="listas-btn-crear"
                >
                  {creandoLista ? "Creando..." : "Crear lista"}
                </button>
                <button
                  onClick={() => { setCrearListaAbierto(false); setNuevaListaNombre(""); }}
                  className="listas-btn-cancelar"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => setCrearListaAbierto(true)} className="listas-nueva">
              <span>＋</span> Nueva lista
            </button>
          )}
        </div>

      </div>
    </div>
  );
}
