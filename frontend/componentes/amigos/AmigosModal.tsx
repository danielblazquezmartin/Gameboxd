"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import "./amigos.css";

type ATab = "siguiendo" | "seguidores" | "notificaciones" | "bloqueados";

interface Usuario {
  id: number;
  username: string;
  foto_perfil: string | null;
}

interface Notif {
  id: number;
  tipo: "nuevo_seguidor" | "nueva_resena";
  datos: any;
  leida: number;
  fecha: string;
}

export default function AmigosModal({ userId, onClose }: { userId: number; onClose: () => void }) {
  const router = useRouter();
  const [tab, setTab] = useState<ATab>("siguiendo");

  const [siguiendo, setSiguiendo] = useState<Usuario[]>([]);
  const [seguidores, setSeguidores] = useState<Usuario[]>([]);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [bloqueados, setBloqueados] = useState<Usuario[]>([]);

  const [loadingSig, setLoadingSig] = useState(true);
  const [loadingSeg, setLoadingSeg] = useState(true);
  const [loadingNotif, setLoadingNotif] = useState(true);
  const [loadingBloq, setLoadingBloq] = useState(true);

  useEffect(() => {
    cargarSiguiendo();
    cargarSeguidores();
    cargarNotificaciones();
    cargarBloqueados();
  }, [userId]);

  const cargarSiguiendo = async () => {
    setLoadingSig(true);
    try {
      const res = await fetch(`http://localhost:4000/api/seguidos/${userId}`);
      if (res.ok) setSiguiendo(await res.json());
    } finally { setLoadingSig(false); }
  };

  const cargarSeguidores = async () => {
    setLoadingSeg(true);
    try {
      const res = await fetch(`http://localhost:4000/api/seguidores/${userId}`);
      if (res.ok) setSeguidores(await res.json());
    } finally { setLoadingSeg(false); }
  };

  const cargarNotificaciones = async () => {
    setLoadingNotif(true);
    try {
      const res = await fetch(`http://localhost:4000/api/notificaciones/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setNotifs(
          data.map((n: any) => ({
            ...n,
            datos: typeof n.datos === "string" ? JSON.parse(n.datos) : n.datos,
          }))
        );
      }
    } finally { setLoadingNotif(false); }
  };

  const marcarLeidas = async () => {
    try {
      await fetch(`http://localhost:4000/api/notificaciones/leidas/todas/${userId}`, { method: "PUT" });
      setNotifs((prev) => prev.map((n) => ({ ...n, leida: 1 })));
    } catch {}
  };

  const borrarNotif = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    try {
      await fetch(`http://localhost:4000/api/notificaciones/${id}`, { method: "DELETE" });
      setNotifs((prev) => prev.filter((n) => n.id !== id));
    } catch {}
  };

  const borrarTodas = async () => {
    try {
      await fetch(`http://localhost:4000/api/notificaciones/todas/${userId}`, { method: "DELETE" });
      setNotifs([]);
    } catch {}
  };

  const cargarBloqueados = async () => {
    setLoadingBloq(true);
    try {
      const res = await fetch(`http://localhost:4000/api/bloqueados/${userId}`);
      if (res.ok) setBloqueados(await res.json());
    } finally { setLoadingBloq(false); }
  };

  const desbloquear = async (e: React.MouseEvent, targetId: number) => {
    e.stopPropagation();
    try {
      await fetch(`http://localhost:4000/api/bloquear/${userId}/${targetId}`, { method: "DELETE" });
      setBloqueados((prev) => prev.filter((u) => u.id !== targetId));
    } catch {}
  };

  const dejarDeSeguir = async (e: React.MouseEvent, targetId: number) => {
    e.stopPropagation();
    try {
      await fetch(`http://localhost:4000/api/seguir/${userId}/${targetId}`, { method: "DELETE" });
      setSiguiendo((prev) => prev.filter((u) => u.id !== targetId));
    } catch {}
  };

  const bloquear = async (e: React.MouseEvent, targetId: number) => {
    e.stopPropagation();
    if (!confirm("¿Bloquear a este usuario? Dejará de seguirte y no podrá volver a hacerlo.")) return;
    try {
      await fetch("http://localhost:4000/api/bloquear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bloqueador_id: userId, bloqueado_id: targetId }),
      });
      setSeguidores((prev) => prev.filter((u) => u.id !== targetId));
      setSiguiendo((prev) => prev.filter((u) => u.id !== targetId));
    } catch {}
  };

  const irAPerfil = (id: number) => {
    router.push(`/usuario/${id}`);
    onClose();
  };

  const unread = notifs.filter((n) => !n.leida).length;

  const formatFecha = (f: string) => {
    try {
      return new Date(f).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
    } catch { return f; }
  };

  return (
    <div className="am-overlay" onClick={onClose}>
      <div className="am-modal" onClick={(e) => e.stopPropagation()}>
        <div className="am-header">
          <h2 className="am-title">Social</h2>
          <button className="am-close" onClick={onClose}>✕</button>
        </div>

        <div className="am-tabs">
          <button
            className={`am-tab ${tab === "siguiendo" ? "active" : ""}`}
            onClick={() => setTab("siguiendo")}
          >
            Siguiendo <span className="am-tab-count">{siguiendo.length}</span>
          </button>
          <button
            className={`am-tab ${tab === "seguidores" ? "active" : ""}`}
            onClick={() => setTab("seguidores")}
          >
            Seguidores <span className="am-tab-count">{seguidores.length}</span>
          </button>
          <button
            className={`am-tab ${tab === "notificaciones" ? "active" : ""}`}
            onClick={() => {
              setTab("notificaciones");
              if (unread > 0) marcarLeidas();
            }}
          >
            Notificaciones {unread > 0 && <span className="am-tab-badge">{unread}</span>}
          </button>
          <button
            className={`am-tab ${tab === "bloqueados" ? "active" : ""}`}
            onClick={() => setTab("bloqueados")}
          >
            Bloqueados <span className="am-tab-count">{bloqueados.length}</span>
          </button>
        </div>

        <div className="am-body">
          {tab === "siguiendo" && (
            loadingSig ? <p className="am-empty">Cargando...</p> :
            siguiendo.length === 0 ? <p className="am-empty">No sigues a nadie todavía.</p> :
            <div className="am-list">
              {siguiendo.map((u) => (
                <div key={u.id} className="am-user-row" onClick={() => irAPerfil(u.id)}>
                  <div className="am-avatar">
                    {u.foto_perfil
                      ? <img src={u.foto_perfil} alt={u.username} />
                      : <span>{u.username[0]?.toUpperCase()}</span>}
                  </div>
                  <span className="am-username">@{u.username}</span>
                  <button
                    className="am-action-btn am-action-unfollow"
                    onClick={(e) => dejarDeSeguir(e, u.id)}
                  >
                    Dejar de seguir
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === "seguidores" && (
            loadingSeg ? <p className="am-empty">Cargando...</p> :
            seguidores.length === 0 ? <p className="am-empty">Nadie te sigue todavía.</p> :
            <div className="am-list">
              {seguidores.map((u) => (
                <div key={u.id} className="am-user-row" onClick={() => irAPerfil(u.id)}>
                  <div className="am-avatar">
                    {u.foto_perfil
                      ? <img src={u.foto_perfil} alt={u.username} />
                      : <span>{u.username[0]?.toUpperCase()}</span>}
                  </div>
                  <span className="am-username">@{u.username}</span>
                  <button
                    className="am-action-btn am-action-block"
                    onClick={(e) => bloquear(e, u.id)}
                  >
                    Bloquear
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === "bloqueados" && (
            loadingBloq ? <p className="am-empty">Cargando...</p> :
            bloqueados.length === 0 ? <p className="am-empty">No has bloqueado a nadie.</p> :
            <div className="am-list">
              {bloqueados.map((u) => (
                <div key={u.id} className="am-user-row">
                  <div className="am-avatar">
                    {u.foto_perfil
                      ? <img src={u.foto_perfil} alt={u.username} />
                      : <span>{u.username[0]?.toUpperCase()}</span>}
                  </div>
                  <span className="am-username">@{u.username}</span>
                  <button
                    className="am-action-btn am-action-unfollow"
                    onClick={(e) => desbloquear(e, u.id)}
                  >
                    Desbloquear
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === "notificaciones" && (
            loadingNotif ? (
              <p className="am-empty">Cargando...</p>
            ) : notifs.length === 0 ? (
              <p className="am-empty">Sin notificaciones aún.</p>
            ) : (
              <>
                <div className="am-notif-toolbar">
                  <button className="am-clear-btn" onClick={borrarTodas}>Borrar todas</button>
                </div>
                <div className="am-list">
                  {notifs.map((n) => (
                    <div
                      key={n.id}
                      className={`am-notif-row ${!n.leida ? "unread" : ""}`}
                      style={n.tipo === "nueva_resena" && n.datos.igdb_id ? { cursor: "pointer" } : undefined}
                      onClick={() => {
                        if (n.tipo === "nueva_resena" && n.datos.igdb_id) {
                          router.push(`/juego/${n.datos.igdb_id}`);
                          onClose();
                        }
                      }}
                    >
                      <div className="am-avatar">
                        {(n.tipo === "nuevo_seguidor" ? n.datos.seguidor_avatar : n.datos.autor_avatar) ? (
                          <img
                            src={n.tipo === "nuevo_seguidor" ? n.datos.seguidor_avatar : n.datos.autor_avatar}
                            alt=""
                          />
                        ) : (
                          <span>
                            {(n.tipo === "nuevo_seguidor"
                              ? n.datos.seguidor_username
                              : n.datos.autor_username
                            )?.[0]?.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="am-notif-text">
                        {n.tipo === "nuevo_seguidor" ? (
                          <p><strong>@{n.datos.seguidor_username}</strong> ha empezado a seguirte</p>
                        ) : (
                          <p>
                            <strong>@{n.datos.autor_username}</strong> ha publicado una reseña de{" "}
                            <strong>{n.datos.juego_titulo}</strong>
                          </p>
                        )}
                        <span className="am-notif-fecha">{formatFecha(n.fecha)}</span>
                      </div>
                      {!n.leida && <span className="am-unread-dot" />}
                      <button className="am-notif-delete" onClick={(e) => borrarNotif(e, n.id)}>✕</button>
                    </div>
                  ))}
                </div>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
