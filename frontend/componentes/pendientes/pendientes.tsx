// Botón de pendiente (watchlist). Toggle: añade el juego a la lista de pendientes o lo elimina.
// Recibe isPendiente del padre y notifica el cambio vía onToggled para que el padre actualice su estado.
// Si el usuario no tiene sesión, llama a onNeedLogin en lugar de intentar la petición.
"use client";
import { useState } from "react";
import "./pendientes.css";

interface PendienteBtnProps {
  user: any;
  juego: any;
  esBuscador: boolean;
  isPendiente: boolean;
  onToggled: (igdbId: string, nowPendiente: boolean) => void;
  onNeedLogin?: () => void;
}

export default function PendienteBtn({
  user,
  juego,
  esBuscador,
  isPendiente,
  onToggled,
  onNeedLogin,
}: PendienteBtnProps) {
  const [alternando, setAlternando] = useState(false);
  const [error, setError] = useState("");

  const alternar = async () => {
    if (!user) {
      onNeedLogin?.();
      return;
    }
    const igdbId = String(juego.id);
    const coverUrl = esBuscador
      ? juego.cover?.url?.replace("t_thumb", "t_cover_big") || ""
      : juego.box_art_url?.replace("{width}", "300").replace("{height}", "400") || "";

    setAlternando(true);
    try {
      if (isPendiente) {
        const res = await fetch(
          `/api/pendientes/${user.id}/${igdbId}`,
          { method: "DELETE" }
        );
        if (!res.ok) throw new Error("Error al eliminar de pendientes");
        onToggled(igdbId, false);
      } else {
        const res = await fetch("/api/pendientes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            usuario_id: user.id,
            igdb_id: igdbId,
            titulo: juego.name,
            cover_url: coverUrl,
          }),
        });
        if (!res.ok) throw new Error("Error al añadir a pendientes");
        onToggled(igdbId, true);
      }
    } catch (e: any) {
      setError(e.message || "Error con pendientes");
      setTimeout(() => setError(""), 3000);
    } finally {
      setAlternando(false);
    }
  };

  return (
    <>
      {/* Toast de error temporal (desaparece a los 3 s) */}
      {error && <div className="pendiente-toast">{error}</div>}

      {/* Botón de toggle: verde con ✓ si ya está en pendientes, gris con + si no */}
      <button
        onClick={alternar}
        disabled={alternando}
        className={`pendiente-btn ${isPendiente ? "pendiente-btn--on" : ""}`}
      >
        {alternando ? "..." : isPendiente ? "✓ Pendiente" : "＋ Pendiente"}
      </button>
    </>
  );
}
