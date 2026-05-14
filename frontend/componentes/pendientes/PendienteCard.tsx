// Tarjeta de juego pendiente usada en la watchlist del perfil.
// Al pulsar la tarjeta abre un modal para valorar el juego.
// Al guardar la valoración: registra el juego en la biblioteca, guarda la reseña y elimina el pendiente.
"use client";

import { useState } from "react";
import { aviso } from "@/lib/aviso";
import { normalizarPortada } from "@/lib/api";
import "./pendientes.css";

interface Props {
  pendiente: { igdb_id: string; titulo: string; cover_url: string };
  userId: number;
  onEliminar: (igdb_id: string) => void;
  onReviewGuardada: () => void;
}

// Selector interactivo de puntuación con soporte de medias estrellas
function EstrellasInteractivas({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [resaltado, setResaltado] = useState<number | null>(null);
  const muestra = resaltado ?? value;
  const calcularValor = (e: React.MouseEvent<HTMLSpanElement>, s: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientX - rect.left < rect.width / 2 ? s - 0.5 : s;
  };
  return (
    <div className="estrellas-selector" onMouseLeave={() => setResaltado(null)}>
      {[1, 2, 3, 4, 5].map((s) => {
        const full = muestra >= s;
        const half = !full && muestra >= s - 0.5;
        return (
          <span
            key={s}
            className="estrella-wrap"
            onMouseMove={(e) => setResaltado(calcularValor(e, s))}
            onClick={(e) => onChange(calcularValor(e, s))}
          >
            <span className="estrella-fondo">★</span>
            <span className="estrella-relleno" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function PendienteCard({ pendiente, userId, onEliminar, onReviewGuardada }: Props) {
  const [modalAbierto, setModalAbierto] = useState(false);
  const [puntuacion, setPuntuacion] = useState(0);
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);

  const abrirModal = () => {
    setPuntuacion(0);
    setTexto("");
    setModalAbierto(true);
  };

  // Registra el juego en la biblioteca (favoritos), guarda la reseña y luego elimina el pendiente
  const guardar = async () => {
    if (puntuacion === 0) { aviso("Selecciona una puntuación", "error"); return; }
    if (texto.trim().length > 0 && texto.trim().length < 30) {
      aviso("Mínimo 30 caracteres o deja vacío", "error");
      return;
    }
    setGuardando(true);
    try {
      const favRes = await fetch("/api/favoritos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: pendiente.titulo,
          igdb_id: pendiente.igdb_id,
          cover_url: pendiente.cover_url,
          usuario_id: userId,
        }),
      });
      const favData = await favRes.json();
      const juegoId = favData.id;

      await fetch("/api/resenas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario_id: userId,
          juego_id: juegoId,
          puntuacion,
          resena: texto.trim(),
        }),
      });

      await fetch(`/api/pendientes/${userId}/${pendiente.igdb_id}`, { method: "DELETE" });

      setModalAbierto(false);
      onEliminar(pendiente.igdb_id);
      onReviewGuardada();
    } catch {
      aviso("Error al guardar la reseña", "error");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <div className="juego-selector tarjeta-pendiente" title={pendiente.titulo} onClick={abrirModal} style={{ cursor: "pointer" }}>
        <img src={normalizarPortada(pendiente.cover_url) || "https://via.placeholder.com/200x300"} alt={pendiente.titulo} />
        {/* e.stopPropagation() evita que el click en X abra el modal de valoración */}
        <button
          className="btn-quitar-ranura"
          onClick={async (e) => {
            e.stopPropagation();
            await fetch(`/api/pendientes/${userId}/${pendiente.igdb_id}`, { method: "DELETE" });
            onEliminar(pendiente.igdb_id);
          }}
        >
          ✕
        </button>
        <div className="pendiente-title">{pendiente.titulo}</div>
        <div className="pendiente-hint">+ Valorar</div>
      </div>

      {modalAbierto && (
        <div className="fondo-modal" onClick={() => setModalAbierto(false)}>
          <div className="modal-edicion" onClick={(e) => e.stopPropagation()}>
            <button className="btn-cerrar" onClick={() => setModalAbierto(false)}>✕</button>
            <h2>Añadir Valoración</h2>
            <p className="titulo-juego-edicion">{pendiente.titulo}</p>
            <div className="formulario-edicion">
              <div className="grupo-campo">
                <label>Puntuación {puntuacion > 0 && <span className="valor-puntuacion">{puntuacion}★</span>}</label>
                <EstrellasInteractivas value={puntuacion} onChange={setPuntuacion} />
              </div>
              <div className="grupo-campo">
                <label>Reseña <span className="opcional">(opcional — mín. 30 caracteres si escribes)</span></label>
                <textarea
                  className="textarea-campo"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="Deja vacío para solo puntuar..."
                  rows={4}
                />
                {texto.trim().length > 0 && texto.trim().length < 30 && (
                  <p className="aviso-campo">Mínimo 30 caracteres o deja vacío</p>
                )}
              </div>
              <button
                className="btn-guardar"
                onClick={guardar}
                disabled={guardando || puntuacion === 0 || (texto.trim().length > 0 && texto.trim().length < 30)}
              >
                {guardando ? "Guardando..." : "Guardar y marcar como jugado"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
