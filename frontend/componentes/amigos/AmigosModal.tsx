// Modal social con tres pestañas: Siguiendo, Seguidores y Notificaciones.
// Al abrir la pestaña de Notificaciones marca todas como leídas automáticamente.
// Las notificaciones de tipo 'nueva_resena' son clicables y navegan al juego correspondiente.
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import "./amigos.css";

type PestanaSocial = "siguiendo" | "seguidores" | "notificaciones";

interface Usuario {
  id: number;
  username: string;
  foto_perfil: string | null;
}

interface Notificacion {
  id: number;
  tipo: "nuevo_seguidor" | "nueva_resena";
  datos: any;
  leida: number;
  fecha: string;
}

export default function AmigosModal({ userId, onClose }: { userId: number; onClose: () => void }) {
  const router = useRouter();
  const [pestana, setPestana] = useState<PestanaSocial>("siguiendo");

  const [siguiendo, setSiguiendo] = useState<Usuario[]>([]);
  const [seguidores, setSeguidores] = useState<Usuario[]>([]);
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    cargar();
  }, [userId]);

  // Carga en paralelo siguiendo, seguidores y notificaciones para reducir el tiempo de espera
  const cargar = async () => {
    setCargando(true);
    try {
      const [sigRes, segRes, notifRes] = await Promise.all([
        fetch(`/api/seguidos/${userId}`),
        fetch(`/api/seguidores/${userId}`),
        fetch(`/api/notificaciones/${userId}`),
      ]);
      if (sigRes.ok) setSiguiendo(await sigRes.json());
      if (segRes.ok) setSeguidores(await segRes.json());
      if (notifRes.ok) {
        const data = await notifRes.json();
        setNotificaciones(data.map((n: any) => ({
          ...n,
          datos: typeof n.datos === "string" ? JSON.parse(n.datos) : n.datos,
        })));
      }
    } finally {
      setCargando(false);
    }
  };

  // Recarga solo las notificaciones (sin resetear cargando global)
  const recargarNotificaciones = async () => {
    try {
      const res = await fetch(`/api/notificaciones/${userId}`);
      if (res.ok) {
        const data = await res.json();
        setNotificaciones(data.map((n: any) => ({
          ...n,
          datos: typeof n.datos === "string" ? JSON.parse(n.datos) : n.datos,
        })));
      }
    } catch {}
  };

  // Marca todas las notificaciones como leídas: se llama al abrir la pestaña de notificaciones
  const marcarLeidas = async () => {
    try {
      await fetch(`/api/notificaciones/leidas/todas/${userId}`, { method: "PUT" });
      setNotificaciones((prev) => prev.map((n) => ({ ...n, leida: 1 })));
    } catch {}
  };

  // e.stopPropagation() necesario porque la fila padre también es clicable (para navegar al perfil)
  const borrarNotificacion = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    try {
      await fetch(`/api/notificaciones/${id}`, { method: "DELETE" });
      setNotificaciones((prev) => prev.filter((n) => n.id !== id));
    } catch {}
  };

  const borrarTodas = async () => {
    try {
      await fetch(`/api/notificaciones/todas/${userId}`, { method: "DELETE" });
      setNotificaciones([]);
    } catch {}
  };

  // e.stopPropagation() para no propagar al onClick de la fila padre
  const dejarDeSeguir = async (e: React.MouseEvent, idDestino: number) => {
    e.stopPropagation();
    try {
      await fetch(`/api/seguir/${userId}/${idDestino}`, { method: "DELETE" });
      setSiguiendo((prev) => prev.filter((u) => u.id !== idDestino));
    } catch {}
  };

  // Cierra el modal al navegar para que no quede superpuesto sobre la página de destino
  const irAPerfil = (id: number) => {
    router.push(`/usuario/${id}`);
    onClose();
  };

  const noLeidas = notificaciones.filter((n) => !n.leida).length;

  const formatearFecha = (f: string) => {
    try {
      return new Date(f).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
    } catch { return f; }
  };

  return (
    <div className="fondo-social" onClick={onClose}>

      {/* ── Panel modal; stopPropagation evita cerrar al clicar dentro ── */}
      <div className="modal-social" onClick={(e) => e.stopPropagation()}>

        {/* ── Cabecera con título y botón cerrar ── */}
        <div className="social-cabecera">
          <h2 className="social-titulo">Social</h2>
          <button className="btn-cerrar-social" onClick={onClose}>✕</button>
        </div>

        {/* ── Pestañas: Siguiendo / Seguidores / Notificaciones ── */}
        <div className="social-pestanas">
          <button
            className={`social-pestana ${pestana === "siguiendo" ? "activa" : ""}`}
            onClick={() => setPestana("siguiendo")}
          >
            Siguiendo <span className="social-conteo">{siguiendo.length}</span>
          </button>
          <button
            className={`social-pestana ${pestana === "seguidores" ? "activa" : ""}`}
            onClick={() => setPestana("seguidores")}
          >
            Seguidores <span className="social-conteo">{seguidores.length}</span>
          </button>
          {/* Al abrir notificaciones se recargan y se marcan como leídas */}
          <button
            className={`social-pestana ${pestana === "notificaciones" ? "activa" : ""}`}
            onClick={() => {
              setPestana("notificaciones");
              recargarNotificaciones();
              if (noLeidas > 0) marcarLeidas();
            }}
          >
            Notificaciones {noLeidas > 0 && <span className="insignia-social">{noLeidas}</span>}
          </button>
        </div>

        {/* ── Cuerpo con scroll: contenido según pestaña activa ── */}
        <div className="social-cuerpo">

          {/* ── Pestaña Siguiendo ── */}
          {pestana === "siguiendo" && (
            cargando ? <p className="social-vacio">Cargando...</p> :
            siguiendo.length === 0 ? <p className="social-vacio">No sigues a nadie todavía.</p> :
            <div className="lista-social">
              {siguiendo.map((u) => (
                <div key={u.id} className="fila-usuario-social" onClick={() => irAPerfil(u.id)}>
                  <div className="social-avatar">
                    {u.foto_perfil
                      ? <img src={u.foto_perfil} alt={u.username} />
                      : <span>{u.username[0]?.toUpperCase()}</span>}
                  </div>
                  <span className="social-nombre">@{u.username}</span>
                  {/* stopPropagation para no navegar al perfil al pulsar el botón */}
                  <button
                    className="btn-accion-social btn-accion-social--dejar"
                    onClick={(e) => dejarDeSeguir(e, u.id)}
                  >
                    Dejar de seguir
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ── Pestaña Seguidores ── */}
          {pestana === "seguidores" && (
            cargando ? <p className="social-vacio">Cargando...</p> :
            seguidores.length === 0 ? <p className="social-vacio">Nadie te sigue todavía.</p> :
            <div className="lista-social">
              {seguidores.map((u) => (
                <div key={u.id} className="fila-usuario-social" onClick={() => irAPerfil(u.id)}>
                  <div className="social-avatar">
                    {u.foto_perfil
                      ? <img src={u.foto_perfil} alt={u.username} />
                      : <span>{u.username[0]?.toUpperCase()}</span>}
                  </div>
                  <span className="social-nombre">@{u.username}</span>
                </div>
              ))}
            </div>
          )}

          {/* ── Pestaña Notificaciones ── */}
          {pestana === "notificaciones" && (
            cargando ? (
              <p className="social-vacio">Cargando...</p>
            ) : notificaciones.length === 0 ? (
              <p className="social-vacio">Sin notificaciones aún.</p>
            ) : (
              <>
                {/* Barra con botón de borrar todas */}
                <div className="barra-notificaciones">
                  <button className="btn-borrar-todo" onClick={borrarTodas}>Borrar todas</button>
                </div>
                <div className="lista-social">
                  {notificaciones.map((n) => (
                    /* Fila clicable solo en notificaciones de nueva_resena con igdb_id */
                    <div
                      key={n.id}
                      className={`fila-notificacion ${!n.leida ? "no-leida" : ""}`}
                      style={n.tipo === "nueva_resena" && n.datos.igdb_id ? { cursor: "pointer" } : undefined}
                      onClick={() => {
                        if (n.tipo === "nueva_resena" && n.datos.igdb_id) {
                          router.push(`/juego/${n.datos.igdb_id}`);
                          onClose();
                        }
                      }}
                    >
                      {/* Avatar del usuario que generó la notificación */}
                      <div className="social-avatar">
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

                      {/* Texto descriptivo y fecha */}
                      <div className="texto-notificacion">
                        {n.tipo === "nuevo_seguidor" ? (
                          <p><strong>@{n.datos.seguidor_username}</strong> ha empezado a seguirte</p>
                        ) : (
                          <p>
                            <strong>@{n.datos.autor_username}</strong> ha publicado una reseña de{" "}
                            <strong>{n.datos.juego_titulo}</strong>
                          </p>
                        )}
                        <span className="fecha-notificacion">{formatearFecha(n.fecha)}</span>
                      </div>

                      {/* Punto verde indicador de no leída */}
                      {!n.leida && <span className="punto-no-leida" />}

                      {/* Botón borrar individual; stopPropagation para no navegar al juego */}
                      <button className="btn-borrar-notificacion" onClick={(e) => borrarNotificacion(e, n.id)}>✕</button>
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
