"use client";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Navbar from "@/componentes/BarNav/BarNav";
import PestanaResena from "@/componentes/pestanaResena/pestanaResena";
import PendienteBtn from "@/componentes/pendientes/pendientes";
import ListasModal from "@/componentes/listas/listas";
import { aviso, avisoConfirm } from "@/lib/aviso";
import "./page.css";

function HalfStarDisplay({ rating }: { rating: number }) {
  return (
    <div className="gd-stars">
      {[1, 2, 3, 4, 5].map((s) => {
        const full = rating >= s;
        const half = !full && rating >= s - 0.5;
        return (
          <span key={s} className="gd-star-wrap">
            <span className="gd-star-bg">★</span>
            <span className="gd-star-fg" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function GameDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [user, setUser] = useState<any>(null);
  const [juego, setJuego] = useState<any>(null);
  const [cargando, setCargando] = useState(true);
  const [resenas, setResenas] = useState<any[]>([]);
  const [status, setStatus] = useState({ favorito: false, pendiente: false, resena: null as any });
  const [modalResenaOpen, setModalResenaOpen] = useState(false);
  const [isPendiente, setIsPendiente] = useState(false);
  const [listasOpen, setListasOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) setUser(JSON.parse(saved));
    cargarJuego();
    cargarResenas();
  }, [id]);

  useEffect(() => {
    if (user && id) cargarStatus();
  }, [user, id]);

  const cargarJuego = async () => {
    setCargando(true);
    try {
      const res = await fetch(`http://localhost:4000/api/juego/${id}`);
      const data = await res.json();
      setJuego(data);
    } catch {
      console.error("Error cargando juego");
    } finally {
      setCargando(false);
    }
  };

  const cargarResenas = async () => {
    try {
      const res = await fetch(`http://localhost:4000/api/juego/${id}/resenas`);
      const data = await res.json();
      setResenas(Array.isArray(data) ? data : []);
    } catch {
      setResenas([]);
    }
  };

  const cargarStatus = async () => {
    try {
      const res = await fetch(`http://localhost:4000/api/juego/${id}/usuario/${user.id}/status`);
      const data = await res.json();
      setStatus(data);
      setIsPendiente(data.pendiente);
    } catch {}
  };

  const eliminarResenaPropia = async () => {
    if (!await avisoConfirm("¿Eliminar tu reseña de este juego?")) return;
    try {
      await fetch(`http://localhost:4000/api/resenas/${user.id}/${status.resena.juego_id}`, { method: "DELETE" });
      aviso("Reseña eliminada", "success");
      cargarStatus();
      cargarResenas();
    } catch { aviso("Error al eliminar la reseña", "error"); }
  };

  const handlePendienteToggled = (_igdbId: string, nowPendiente: boolean) => {
    setIsPendiente(nowPendiente);
    setStatus((prev) => ({ ...prev, pendiente: nowPendiente }));
  };

  const getCoverUrl = () => {
    if (!juego?.cover?.url) return null;
    const url = juego.cover.url.startsWith("//") ? "https:" + juego.cover.url : juego.cover.url;
    return url.replace("t_thumb", "t_cover_big");
  };

  const getBackdropUrl = () => {
    const sc = juego?.screenshots?.[0]?.url;
    if (!sc) return getCoverUrl();
    const url = sc.startsWith("//") ? "https:" + sc : sc;
    return url.replace("t_thumb", "t_screenshot_big");
  };

  const getYear = () => {
    if (!juego?.first_release_date) return null;
    return new Date(juego.first_release_date * 1000).getFullYear();
  };

  const getDeveloper = () => {
    if (!juego?.involved_companies?.length) return null;
    const dev = juego.involved_companies.find((c: any) => c.developer);
    return dev?.company?.name || juego.involved_companies[0]?.company?.name || null;
  };

  const coverUrl = getCoverUrl();
  const backdropUrl = getBackdropUrl();

  if (cargando) {
    return (
      <div className="gd-root">
        <Navbar />
        <p className="gd-spinner">Cargando...</p>
      </div>
    );
  }

  if (!juego) {
    return (
      <div className="gd-root">
        <Navbar />
        <p className="gd-spinner">Juego no encontrado</p>
      </div>
    );
  }

  return (
    <div className="gd-root">
      <Navbar />

      {backdropUrl && (
        <div className="gd-hero">
          <img src={backdropUrl} alt="" className="gd-hero-img" />
          <div className="gd-hero-overlay" />
        </div>
      )}

      <div className="gd-content">
        <div className="gd-main">

          <div className="gd-cover-wrap">
            {coverUrl ? (
              <img src={coverUrl} alt={juego.name} className="gd-cover" />
            ) : (
              <div className="gd-cover-placeholder">{juego.name?.[0]}</div>
            )}
          </div>

          <div className="gd-info">
            <div className="gd-title-row">
              <h1 className="gd-title">{juego.name}</h1>
              {getYear() && <span className="gd-year">{getYear()}</span>}
            </div>
            {getDeveloper() && (
              <p className="gd-developer">
                Desarrollado por <span>{getDeveloper()}</span>
              </p>
            )}
            {juego.genres?.length > 0 && (
              <div className="gd-tags">
                {juego.genres.map((g: any) => (
                  <span key={g.name} className="gd-tag gd-tag--genre">{g.name}</span>
                ))}
              </div>
            )}
            {juego.summary && <p className="gd-summary">{juego.summary}</p>}
            {juego.platforms?.length > 0 && (
              <div className="gd-platforms">
                <span className="gd-platforms-label">Plataformas</span>
                <div className="gd-tags">
                  {juego.platforms.map((p: any) => (
                    <span key={p.name} className="gd-tag">{p.name}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="gd-actions">
            {user ? (
              <>
                <div className="gd-action-row">
                  <button
                    className="gd-action-badge gd-action-badge--btn"
                    onClick={() => setListasOpen(true)}
                  >
                    <span className="gd-action-icon">☰</span>
                    <span className="gd-action-label">Lista</span>
                  </button>
                  <div className={`gd-action-badge ${status.pendiente ? "gd-action-badge--on" : ""}`}>
                    <span className="gd-action-icon">⏱</span>
                    <span className="gd-action-label">Pendiente</span>
                  </div>
                  <div className={`gd-action-badge ${status.resena ? "gd-action-badge--on" : ""}`}>
                    <span className="gd-action-icon">✏</span>
                    <span className="gd-action-label">Reseñado</span>
                  </div>
                </div>

                {status.resena && (
                  <div className="gd-user-rating">
                    <p className="gd-user-rating-label">Tu puntuación</p>
                    <HalfStarDisplay rating={status.resena.puntuacion} />
                  </div>
                )}

                <button className="gd-btn-resena" onClick={() => setModalResenaOpen(true)}>
                  {status.resena ? "Editar reseña" : "+ Añadir reseña"}
                </button>
                {status.resena && (
                  <button className="gd-btn-eliminar" onClick={eliminarResenaPropia}>
                    Eliminar reseña
                  </button>
                )}

                <PendienteBtn
                  user={user}
                  juego={{ id, name: juego.name, cover: juego.cover }}
                  esBuscador={true}
                  isPendiente={isPendiente}
                  onToggled={handlePendienteToggled}
                />
              </>
            ) : (
              <p className="gd-login-hint">Inicia sesión para guardar tu actividad</p>
            )}
          </div>
        </div>

        <div className="gd-resenas">
          <h2 className="gd-resenas-title">
            <span className="gd-resenas-accent" />
            Reseñas de la comunidad
          </h2>
          {resenas.length > 0 && (() => {
            const promedio = resenas.reduce((s, r) => s + Number(r.puntuacion), 0) / resenas.length;
            return (
              <div className="gd-promedio">
                <HalfStarDisplay rating={promedio} />
                <span className="gd-promedio-num">{promedio.toFixed(1)}</span>
                <span className="gd-promedio-total">({resenas.length} {resenas.length === 1 ? "valoración" : "valoraciones"})</span>
              </div>
            );
          })()}
          {resenas.length === 0 ? (
            <p className="gd-resenas-empty">Aún no hay reseñas. ¡Sé el primero!</p>
          ) : (
            <div className="gd-resenas-list">
              {resenas.map((r, i) => (
                <div key={i} className="gd-resena-card">
                  <div className="gd-resena-header">
                    <div className="gd-resena-avatar">
                      {r.foto_perfil ? (
                        <img src={r.foto_perfil} alt={r.username} />
                      ) : (
                        <span>{r.username?.[0]?.toUpperCase()}</span>
                      )}
                    </div>
                    <div className="gd-resena-meta">
                      <span className="gd-resena-username">@{r.username}</span>
                      <HalfStarDisplay rating={r.puntuacion} />
                    </div>
                    <span className="gd-resena-fecha">
                      {new Date(r.fecha_creada).toLocaleDateString("es-ES", {
                        year: "numeric", month: "short", day: "numeric",
                      })}
                    </span>
                  </div>
                  {r.resena && <p className="gd-resena-text">{r.resena}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {juego && user && (
        <PestanaResena
          gameId={String(id)}
          gameTitle={juego.name}
          gameCover={coverUrl}
          usuarioId={String(user.id)}
          isOpen={modalResenaOpen}
          onClose={() => setModalResenaOpen(false)}
          onSubmit={() => { cargarResenas(); cargarStatus(); }}
        />
      )}

      <ListasModal
        user={user}
        game={juego ? { id, name: juego.name, cover: juego.cover, _esBuscador: true } : null}
        isOpen={listasOpen}
        onClose={() => setListasOpen(false)}
      />
    </div>
  );
}
