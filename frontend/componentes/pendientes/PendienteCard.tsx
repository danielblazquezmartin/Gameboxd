"use client";

import { useState } from "react";
import { aviso } from "@/lib/aviso";
import "./pendientes.css";

interface Props {
  pendiente: { igdb_id: string; titulo: string; cover_url: string };
  userId: number;
  onEliminar: (igdb_id: string) => void;
  onReviewGuardada: () => void;
}

function InteractiveStars({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hov, setHov] = useState<number | null>(null);
  const disp = hov ?? value;
  const getV = (e: React.MouseEvent<HTMLSpanElement>, s: number) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX - r.left < r.width / 2 ? s - 0.5 : s;
  };
  return (
    <div className="pc-stars" onMouseLeave={() => setHov(null)}>
      {[1, 2, 3, 4, 5].map((s) => {
        const full = disp >= s;
        const half = !full && disp >= s - 0.5;
        return (
          <span
            key={s}
            className="pc-star-wrap"
            onMouseMove={(e) => setHov(getV(e, s))}
            onClick={(e) => onChange(getV(e, s))}
          >
            <span className="pc-star-bg">★</span>
            <span className="pc-star-fg" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function PendienteCard({ pendiente, userId, onEliminar, onReviewGuardada }: Props) {
  const [modalOpen, setModalOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [texto, setTexto] = useState("");
  const [guardando, setGuardando] = useState(false);

  const abrirModal = () => {
    setRating(0);
    setTexto("");
    setModalOpen(true);
  };

  const guardar = async () => {
    if (rating === 0) { aviso("Selecciona una puntuación", "error"); return; }
    if (texto.trim().length > 0 && texto.trim().length < 30) {
      aviso("Mínimo 30 caracteres o deja vacío", "error");
      return;
    }
    setGuardando(true);
    try {
      // Añadir el juego a la biblioteca para obtener juego_id
      const favRes = await fetch("http://localhost:4000/api/favoritos", {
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

      // Guardar la reseña
      await fetch("http://localhost:4000/api/resenas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario_id: userId,
          juego_id: juegoId,
          puntuacion: rating,
          resena: texto.trim(),
        }),
      });

      // Eliminar de pendientes
      await fetch(`http://localhost:4000/api/pendientes/${userId}/${pendiente.igdb_id}`, {
        method: "DELETE",
      });

      setModalOpen(false);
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
      <div className="picker-game pendiente-card" title={pendiente.titulo} onClick={abrirModal} style={{ cursor: "pointer" }}>
        <img src={pendiente.cover_url || "https://via.placeholder.com/200x300"} alt={pendiente.titulo} />
        <button
          className="slot-remove"
          onClick={(e) => { e.stopPropagation(); onEliminar(pendiente.igdb_id); }}
        >
          ✕
        </button>
        <div className="pendiente-title">{pendiente.titulo}</div>
        <div className="pendiente-hint">+ Valorar</div>
      </div>

      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal-edit-perfil" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setModalOpen(false)}>✕</button>
            <h2>Añadir Valoración</h2>
            <p className="edit-review-game">{pendiente.titulo}</p>
            <div className="edit-form">
              <div className="form-group">
                <label>Puntuación {rating > 0 && <span className="rating-label-val">{rating}★</span>}</label>
                <InteractiveStars value={rating} onChange={setRating} />
              </div>
              <div className="form-group">
                <label>Reseña <span className="optional">(opcional — mín. 30 caracteres si escribes)</span></label>
                <textarea
                  className="form-textarea"
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="Deja vacío para solo puntuar..."
                  rows={4}
                />
                {texto.trim().length > 0 && texto.trim().length < 30 && (
                  <p className="field-hint">Mínimo 30 caracteres o deja vacío</p>
                )}
              </div>
              <button
                className="save-btn"
                onClick={guardar}
                disabled={guardando || rating === 0 || (texto.trim().length > 0 && texto.trim().length < 30)}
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
