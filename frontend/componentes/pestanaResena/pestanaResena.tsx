'use client';

import React, { useState, useEffect } from 'react';
import { aviso } from '@/lib/aviso';
import './pestanaResena.css';

interface PestanaResenaProps {
  gameId: string;
  gameTitle: string;
  gameCover: string;
  usuarioId: string;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

function HalfStarRating({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const display = hovered ?? value;

  const getVal = (e: React.MouseEvent<HTMLSpanElement>, star: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientX - rect.left < rect.width / 2 ? star - 0.5 : star;
  };

  return (
    <div className="stars" onMouseLeave={() => setHovered(null)}>
      {[1, 2, 3, 4, 5].map((s) => {
        const full = display >= s;
        const half = !full && display >= s - 0.5;
        return (
          <span
            key={s}
            className="star-interactive"
            onMouseMove={(e) => setHovered(getVal(e, s))}
            onClick={(e) => onChange(getVal(e, s))}
          >
            <span className="star-bg-el">★</span>
            <span className="star-fg-el" style={{ width: full ? '100%' : half ? '50%' : '0%' }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

const PestanaResena: React.FC<PestanaResenaProps> = ({
  gameId, gameTitle, gameCover, usuarioId, isOpen, onClose, onSubmit
}) => {
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState('');
  const [modoResena, setModoResena] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [existingReview, setExistingReview] = useState<any>(null);
  const [juegoId, setJuegoId] = useState<number | null>(null);

  useEffect(() => {
    if (isOpen && gameId && usuarioId) {
      guardarJuegoYCargarResena();
    }
  }, [isOpen, gameId, usuarioId]);

  const guardarJuegoYCargarResena = async () => {
    setError('');
    try {
      const favRes = await fetch('/api/favoritos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titulo: gameTitle, igdb_id: Number(gameId), cover_url: gameCover, usuario_id: Number(usuarioId) })
      });
      if (favRes.status === 401) {
        localStorage.removeItem("user");
        window.dispatchEvent(new CustomEvent("userChanged"));
        setError("Sesión expirada. Por favor, inicia sesión de nuevo.");
        onClose();
        return;
      }
      const favData = await favRes.json();
      if (!favRes.ok || !favData.id) {
        setError("No se pudo sincronizar el ID del juego.");
        return;
      }
      setJuegoId(favData.id);
      const resenaRes = await fetch(`/api/resenas/${usuarioId}/${favData.id}`);
      if (resenaRes.ok) {
        const data = await resenaRes.json();
        if (data?.puntuacion) {
          setExistingReview(data);
          setRating(data.puntuacion);
          const tieneTexto = data.resena?.trim().length > 0;
          setReview(tieneTexto ? data.resena : '');
          setModoResena(tieneTexto);
        }
      }
    } catch (err) {
      setError("Error de conexión al servidor local.");
    }
  };

  const handleSubmit = async () => {
    if (rating === 0) { setError('Por favor, selecciona una puntuación.'); return; }
    if (modoResena && review.length < 30) { setError('La reseña debe tener al menos 30 caracteres.'); return; }
    if (!juegoId) { setError('Error: El juego no está registrado.'); return; }
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/resenas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario_id: Number(usuarioId), juego_id: Number(juegoId), puntuacion: rating, resena: modoResena ? review : '' })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Error al guardar');
      fetch(`/api/pendientes/${usuarioId}/${gameId}`, { method: 'DELETE' }).catch(() => {});
      aviso(existingReview ? '¡Actualizado!' : modoResena ? '¡Reseña publicada!' : '¡Puntuación guardada!', 'success');
      onSubmit();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al conectar.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <button className="close-btn" onClick={onClose}>&times;</button>
        <div className="modal-header">
          {gameCover && <img src={gameCover} alt={gameTitle} className="modal-cover" />}
          <h2>{gameTitle}</h2>
          {existingReview && <p className="edit-indicator">✏️ Editando valoración guardada</p>}
        </div>

        <div className="modo-toggle">
          <button className={`modo-btn ${modoResena ? 'active' : ''}`} onClick={() => setModoResena(true)}>Con reseña</button>
          <button className={`modo-btn ${!modoResena ? 'active' : ''}`} onClick={() => setModoResena(false)}>Solo puntuar</button>
        </div>

        <div className="rating-section">
          <label>Puntuación {rating > 0 && <span className="rating-value">{rating} ★</span>}</label>
          <HalfStarRating value={rating} onChange={setRating} />
        </div>

        {modoResena ? (
          <div className="review-section">
            <label htmlFor="review">Tu opinión</label>
            <textarea id="review" value={review} onChange={(e) => setReview(e.target.value)} placeholder="Mínimo 30 caracteres..." />
            <div className="review-footer">
              <span className={`char-count ${review.length < 30 ? 'insufficient' : 'sufficient'}`}>{review.length}/30 caracteres</span>
            </div>
          </div>
        ) : (
          <p className="solo-puntuar-hint">Solo se guardará la puntuación. No aparecerá en el diario.</p>
        )}

        {error && <div className="error-message-box">{error}</div>}

        <button
          className="submit-btn"
          onClick={handleSubmit}
          disabled={loading || rating === 0 || (modoResena && review.length < 30)}
        >
          {loading ? 'Guardando...' : existingReview ? 'Actualizar' : modoResena ? 'Publicar reseña' : 'Guardar puntuación'}
        </button>
      </div>
    </div>
  );
};

export default PestanaResena;
