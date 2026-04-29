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
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState("");

  const toggle = async () => {
    if (!user) {
      onNeedLogin?.();
      return;
    }
    const igdbId = String(juego.id);
    const coverUrl = esBuscador
      ? juego.cover?.url?.replace("t_thumb", "t_cover_big") || ""
      : juego.box_art_url?.replace("{width}", "300").replace("{height}", "400") || "";

    setToggling(true);
    try {
      if (isPendiente) {
        const res = await fetch(
          `http://localhost:4000/api/pendientes/${user.id}/${igdbId}`,
          { method: "DELETE" }
        );
        if (!res.ok) throw new Error("Error al eliminar de pendientes");
        onToggled(igdbId, false);
      } else {
        const res = await fetch("http://localhost:4000/api/pendientes", {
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
      setToggling(false);
    }
  };

  return (
    <>
      {error && <div className="pendiente-toast">{error}</div>}
      <button
        onClick={toggle}
        disabled={toggling}
        className={`pendiente-btn ${isPendiente ? "pendiente-btn--on" : ""}`}
      >
        {toggling ? "..." : isPendiente ? "✓ Pendiente" : "＋ Pendiente"}
      </button>
    </>
  );
}
