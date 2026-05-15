// Sistema global de notificaciones y confirmaciones.
// Escucha eventos de ventana ('showToast', 'showConfirm') para desacoplarse del árbol de componentes:
// cualquier parte del código puede lanzar un aviso sin prop drilling usando lib/aviso.ts.
// Los toasts desaparecen solos tras 3 segundos; las confirmaciones esperan la respuesta del usuario.
"use client";
import { useEffect, useState } from "react";
import "./avisos.css";

interface AvisoItem {
  id: number;
  msg: string;
  tipo: "success" | "error" | "info";
}

interface ConfirmacionItem {
  id: number;
  msg: string;
  resolve: (v: boolean) => void;
}

export default function Aviso() {
  const [avisos, setAvisos] = useState<AvisoItem[]>([]);
  const [confirmacion, setConfirmacion] = useState<ConfirmacionItem | null>(null);

  useEffect(() => {
    const alAviso = (e: Event) => {
      const { msg, tipo = "info" } = (e as CustomEvent).detail;
      const id = Date.now() + Math.random();
      setAvisos((prev) => [...prev, { id, msg, tipo }]);
      setTimeout(() => setAvisos((prev) => prev.filter((t) => t.id !== id)), 3000);
    };
    const alConfirmar = (e: Event) => {
      const { msg, resolve } = (e as CustomEvent).detail;
      setConfirmacion({ id: Date.now(), msg, resolve });
    };
    window.addEventListener("showToast", alAviso);
    window.addEventListener("showConfirm", alConfirmar);
    return () => {
      window.removeEventListener("showToast", alAviso);
      window.removeEventListener("showConfirm", alConfirmar);
    };
  }, []);

  const responder = (val: boolean) => {
    confirmacion?.resolve(val);
    setConfirmacion(null);
  };

  return (
    <div className="avisos-contenedor">

      {/* ── Cola de toasts; cada uno desaparece a los 3 s automáticamente ── */}
      {avisos.map((a) => (
        <div
          key={a.id}
          className={`aviso aviso--${a.tipo === "success" ? "exito" : a.tipo === "error" ? "error" : "info"}`}
        >
          {a.msg}
        </div>
      ))}

      {/* ── Diálogo de confirmación; bloquea hasta que el usuario responde ── */}
      {confirmacion && (
        <div className="aviso-confirmacion">
          <p className="aviso-confirmacion-mensaje">{confirmacion.msg}</p>
          <div className="aviso-confirmacion-botones">
            <button className="btn-aceptar-confirmacion" onClick={() => responder(true)}>Confirmar</button>
            <button className="aviso-confirmacion-cancelar" onClick={() => responder(false)}>Cancelar</button>
          </div>
        </div>
      )}

    </div>
  );
}
