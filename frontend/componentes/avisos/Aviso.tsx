"use client";
import { useEffect, useState } from "react";
import "./avisos.css";

interface ToastItem {
  id: number;
  msg: string;
  tipo: "success" | "error" | "info";
}

interface ConfirmItem {
  id: number;
  msg: string;
  resolve: (v: boolean) => void;
}

export default function Aviso() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmacion, setConfirmacion] = useState<ConfirmItem | null>(null);

  useEffect(() => {
    const onToast = (e: Event) => {
      const { msg, tipo = "info" } = (e as CustomEvent).detail;
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, msg, tipo }]);
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
    };
    const onConfirm = (e: Event) => {
      const { msg, resolve } = (e as CustomEvent).detail;
      setConfirmacion({ id: Date.now(), msg, resolve });
    };
    window.addEventListener("showToast", onToast);
    window.addEventListener("showConfirm", onConfirm);
    return () => {
      window.removeEventListener("showToast", onToast);
      window.removeEventListener("showConfirm", onConfirm);
    };
  }, []);

  const responder = (val: boolean) => {
    confirmacion?.resolve(val);
    setConfirmacion(null);
  };

  return (
    <div className="toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast--${t.tipo}`}>{t.msg}</div>
      ))}
      {confirmacion && (
        <div className="toast-confirm">
          <p className="toast-confirm-msg">{confirmacion.msg}</p>
          <div className="toast-confirm-btns">
            <button className="toast-confirm-ok" onClick={() => responder(true)}>Confirmar</button>
            <button className="toast-confirm-cancel" onClick={() => responder(false)}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
