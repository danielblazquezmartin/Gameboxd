"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/componentes/BarNav/BarNav";
import LoginModal from "@/componentes/LoginModal/LoginModal";
import { normCover } from "@/lib/api";
import "./page.css";

type Tab = "perfil" | "resenas" | "listas" | "pendientes";
const TAB_LABELS: Record<Tab, string> = { perfil: "Perfil", resenas: "Reseñas", listas: "Listas", pendientes: "Pendientes" };
const HALF_STARS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

function HalfStarDisplay({ rating }: { rating: number }) {
  return (
    <div className="up-stars">
      {[1, 2, 3, 4, 5].map((s) => {
        const full = rating >= s;
        const half = !full && rating >= s - 0.5;
        return (
          <span key={s} className="up-star-wrap">
            <span className="up-star-bg">★</span>
            <span className="up-star-fg" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function UsuarioPublicoPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [perfil, setPerfil] = useState<any>(null);
  const [favoritos, setFavoritos] = useState<any[]>([]);
  const [resenas, setResenas] = useState<any[]>([]);
  const [listas, setListas] = useState<any[]>([]);
  const [listaJuegos, setListaJuegos] = useState<Record<number, any[]>>({});
  const [pendientes, setPendientes] = useState<any[]>([]);
  const [siguiendo, setSiguiendo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("perfil");
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);
  const [filtroEstrellas, setFiltroEstrellas] = useState<number | null>(null);
  const [expandedLista, setExpandedLista] = useState<number | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("user");
    const u = saved ? JSON.parse(saved) : null;
    setCurrentUser(u);
    if (id) cargar(u);
  }, [id]);

  const cargar = async (u: any) => {
    setLoading(true);
    try {
      const esPropio = u && String(u.id) === String(id);
      const [pRes, fRes, rRes, lRes, peRes] = await Promise.all([
        fetch(`/api/usuario/${id}/publico`),
        fetch(`/api/usuario/${id}/favoritos-destacados`),
        fetch(`/api/resenas/usuario/${id}`),
        fetch(`/api/listas/usuario/${id}`),
        fetch(`/api/pendientes/${id}`),
      ]);
      if (pRes.ok) setPerfil(await pRes.json());
      if (fRes.ok) setFavoritos(await fRes.json());
      if (rRes.ok) setResenas(await rRes.json());
      if (lRes.ok) {
        const lData = await lRes.json();
        setListas(lData);
        const juegosMap: Record<number, any[]> = {};
        await Promise.all(lData.map(async (l: any) => {
          const r = await fetch(`/api/listas/${l.id}/juegos`);
          if (r.ok) juegosMap[l.id] = await r.json();
        }));
        setListaJuegos(juegosMap);
      }
      if (peRes.ok) setPendientes(await peRes.json());
      if (u && !esPropio) {
        const sigRes = await fetch(`/api/seguir/${u.id}/${id}`);
        if (sigRes.ok) setSiguiendo((await sigRes.json()).siguiendo);
      } else {
        setSiguiendo(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleSeguir = async () => {
    if (!currentUser) return;
    if (siguiendo) {
      await fetch(`/api/seguir/${currentUser.id}/${id}`, { method: "DELETE" });
      setSiguiendo(false);
      setPerfil((p: any) => p ? { ...p, seguidores: Math.max(0, (p.seguidores ?? 1) - 1) } : p);
    } else {
      await fetch("/api/seguir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seguidor_id: currentUser.id, seguido_id: id }),
      });
      setSiguiendo(true);
      setPerfil((p: any) => p ? { ...p, seguidores: (p.seguidores ?? 0) + 1 } : p);
    }
  };

  const avatarColor = (name: string) =>
    ["#22c55e", "#3b82f6", "#8b5cf6", "#f59e0b", "#ec4899"][name?.charCodeAt(0) % 5] ?? "#22c55e";

  const estrellaLabel = (n: number) => "★".repeat(Math.floor(n)) + (n % 1 ? "½" : "");

  const esPropio = currentUser && String(currentUser.id) === String(id);
  const puedeVerContenido = esPropio || siguiendo;
  const resenasConTexto = resenas.filter((r) => r.resena && r.resena.trim().length > 0);
  const resenasFiltradas = filtroEstrellas !== null
    ? resenas.filter((r) => Number(r.puntuacion) === filtroEstrellas)
    : resenasConTexto;

  const histogramData = HALF_STARS.map((star) => ({
    star, count: resenas.filter((r) => Number(r.puntuacion) === star).length,
  }));
  const maxCount = Math.max(...histogramData.map((h) => h.count), 1);

  const clickHistograma = (star: number) => {
    setFiltroEstrellas(filtroEstrellas === star ? null : star);
    setActiveTab("resenas");
  };

  if (loading) return <div className="up-root"><Navbar /><div className="up-spinner">Cargando perfil...</div></div>;
  if (!perfil) return <div className="up-root"><Navbar /><div className="up-spinner">Usuario no encontrado.</div></div>;

  return (
    <div className="up-root">
      <Navbar />
      <div className="up-content">

        {/* Header */}
        <div className="up-header">
          <div className="up-avatar" style={{ backgroundColor: perfil.foto_perfil ? "transparent" : avatarColor(perfil.username) }}>
            {perfil.foto_perfil
              ? <img src={perfil.foto_perfil} alt={perfil.username} />
              : <span>{perfil.username?.[0]?.toUpperCase()}</span>}
          </div>
          <div className="up-info">
            <h1 className="up-username">@{perfil.username}</h1>
            <div className="up-stats">
              <div className="up-stat">
                <span className="up-stat-num">{perfil.seguidores ?? 0}</span>
                <span className="up-stat-label">Seguidores</span>
              </div>
              <div className="up-stat">
                <span className="up-stat-num">{puedeVerContenido ? (perfil.totalResenas ?? 0) : "—"}</span>
                <span className="up-stat-label">Reseñas</span>
              </div>
              <div className="up-stat">
                <span className="up-stat-num">{puedeVerContenido && perfil.promedio ? Number(perfil.promedio).toFixed(1) : "—"}</span>
                <span className="up-stat-label">Promedio</span>
              </div>
            </div>
            {currentUser && !esPropio && (
              <button className={`up-follow-btn ${siguiendo ? "up-follow-btn--siguiendo" : ""}`} onClick={toggleSeguir}>
                {siguiendo ? "Siguiendo" : "Seguir"}
              </button>
            )}
          </div>
        </div>

        {!puedeVerContenido ? (
          <div className="up-privado">
            <p className="up-privado-icon">🔒</p>
            <p className="up-privado-msg">Sigue a <strong>@{perfil.username}</strong> para ver sus reseñas y favoritos.</p>
            {currentUser && <button className="up-follow-btn" onClick={toggleSeguir}>Seguir</button>}
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="up-tabs">
              {(Object.keys(TAB_LABELS) as Tab[]).map((tab) => (
                <button
                  key={tab}
                  className={`up-tab ${activeTab === tab ? "active" : ""}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {TAB_LABELS[tab]}
                  {tab === "resenas" && filtroEstrellas !== null && <span className="up-tab-dot" />}
                  {tab === "pendientes" && pendientes.length > 0 && <span className="up-tab-count">{pendientes.length}</span>}
                </button>
              ))}
            </div>

            {/* Tab: Perfil */}
            {activeTab === "perfil" && (
              <>
                {favoritos.length > 0 && (
                  <section className="up-section">
                    <h2 className="up-section-title">Favoritos</h2>
                    <div className="up-favs">
                      {favoritos.map((j) => (
                        <div key={j.igdb_id} className="up-fav-card" title={j.titulo} onClick={() => router.push(`/juego/${j.igdb_id}`)}>
                          <img src={normCover(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {resenas.length > 0 && (
                  <section className="up-section">
                    <h2 className="up-section-title">Actividad Reciente</h2>
                    <div className="up-activity-row">
                      {resenas.slice(0, 4).map((r) => (
                        <div key={r.id} className="up-activity-card" onClick={() => router.push(`/juego/${r.igdb_id}`)}>
                          <img src={normCover(r.cover_url) || "https://via.placeholder.com/100x150"} alt={r.titulo} />
                          <div className="up-activity-meta">
                            <HalfStarDisplay rating={Number(r.puntuacion)} />
                            {r.resena?.trim().length > 0 && <span className="up-activity-review-icon">≡</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                    {resenasConTexto.length > 0 && (
                      <button className="up-more-btn" onClick={() => setActiveTab("resenas")}>Más actividad <span>›</span></button>
                    )}
                  </section>
                )}

                {resenas.length > 0 && (
                  <section className="up-section up-histogram-section">
                    <div className="up-histogram">
                      {histogramData.map(({ star, count }) => (
                        <div
                          key={star}
                          className={`up-histogram-bar-wrap ${filtroEstrellas === star ? "active-filter" : ""}`}
                          onMouseEnter={() => setHoveredBar(star)}
                          onMouseLeave={() => setHoveredBar(null)}
                          onClick={() => clickHistograma(star)}
                        >
                          {hoveredBar === star && (
                            <div className="up-histogram-tooltip">{count} {count === 1 ? "val." : "vals."}</div>
                          )}
                          <div className="up-histogram-bar" style={{ height: `${Math.max((count / maxCount) * 60, count > 0 ? 4 : 0)}px` }} />
                        </div>
                      ))}
                    </div>
                    <div className="up-histogram-labels">
                      {histogramData.map(({ star }) => (
                        <span key={star} className="up-hist-num">{star % 1 ? star : star.toFixed(0)}</span>
                      ))}
                    </div>
                    {filtroEstrellas !== null && (
                      <p className="up-histogram-hint">
                        Filtrando {estrellaLabel(filtroEstrellas)} en Reseñas
                        <button className="up-clear-filter" onClick={() => setFiltroEstrellas(null)}>Quitar filtro</button>
                      </p>
                    )}
                  </section>
                )}
              </>
            )}

            {/* Tab: Reseñas */}
            {activeTab === "resenas" && (
              <section className="up-section">
                <div className="up-resenas-header">
                  <h2 className="up-section-title">Reseñas ({resenasConTexto.length})</h2>
                  {filtroEstrellas !== null && (
                    <div className="up-filter-badge">
                      {estrellaLabel(filtroEstrellas)}
                      <button onClick={() => setFiltroEstrellas(null)}>✕</button>
                    </div>
                  )}
                </div>
                {resenasFiltradas.length === 0 ? (
                  <p className="up-empty">{resenasConTexto.length === 0 ? "Este usuario no ha escrito reseñas todavía." : "No hay reseñas con esa puntuación."}</p>
                ) : (
                  <div className="up-resenas">
                    {resenasFiltradas.map((r) => (
                      <div key={r.id} className="up-resena-card" onClick={() => router.push(`/juego/${r.igdb_id}`)}>
                        <img src={normCover(r.cover_url) || "https://via.placeholder.com/100x150"} alt={r.titulo} className="up-resena-cover" />
                        <div className="up-resena-body">
                          <p className="up-resena-titulo">{r.titulo}</p>
                          <HalfStarDisplay rating={Number(r.puntuacion)} />
                          <p className="up-resena-text">{r.resena}</p>
                          <span className="up-resena-fecha">
                            {new Date(r.fecha_creada).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Tab: Listas */}
            {activeTab === "listas" && (
              <section className="up-section">
                <h2 className="up-section-title">Listas ({listas.length})</h2>
                {listas.length === 0 ? (
                  <p className="up-empty">Este usuario no tiene listas todavía.</p>
                ) : (
                  <div className="up-listas">
                    {listas.map((l) => {
                      const juegos = listaJuegos[l.id] ?? [];
                      const abierta = expandedLista === l.id;
                      return (
                        <div key={l.id} className={`up-lista-card ${abierta ? "up-lista-card--open" : ""}`}>
                          <div className="up-lista-header" onClick={() => setExpandedLista(abierta ? null : l.id)}>
                            <div className="up-lista-info">
                              <p className="up-lista-nombre">{l.nombre}</p>
                              {l.descripcion && <p className="up-lista-desc">{l.descripcion}</p>}
                              <span className="up-lista-count">{juegos.length} juego{juegos.length !== 1 ? "s" : ""}</span>
                            </div>
                            <div className="up-lista-right">
                              {!abierta && juegos.length > 0 && (
                                <div className="up-lista-covers">
                                  {juegos.slice(0, 4).map((j) => {
                                    const cover = normCover(j.cover_url);
                                    return (
                                      <div key={j.igdb_id} className="up-lista-cover">
                                        {cover ? <img src={cover} alt={j.titulo} /> : <div className="up-fav-placeholder">{j.titulo?.[0]}</div>}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                              <span className="up-lista-arrow">{abierta ? "▲" : "▼"}</span>
                            </div>
                          </div>
                          {abierta && (
                            <div className="up-lista-expanded">
                              {juegos.map((j) => {
                                const cover = normCover(j.cover_url);
                                return (
                                  <div key={j.igdb_id} className="up-lista-expanded-cover" title={j.titulo} onClick={() => router.push(`/juego/${j.igdb_id}`)}>
                                    {cover ? <img src={cover} alt={j.titulo} /> : <div className="up-fav-placeholder">{j.titulo?.[0]}</div>}
                                    <p className="up-lista-expanded-titulo">{j.titulo}</p>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Tab: Pendientes */}
            {activeTab === "pendientes" && (
              <section className="up-section">
                <h2 className="up-section-title">Pendientes ({pendientes.length})</h2>
                {pendientes.length === 0 ? (
                  <p className="up-empty">Este usuario no tiene juegos pendientes.</p>
                ) : (
                  <div className="up-favs up-favs--wrap">
                    {pendientes.map((j) => (
                      <div key={j.igdb_id} className="up-fav-card" title={j.titulo} onClick={() => router.push(`/juego/${j.igdb_id}`)}>
                        {j.cover_url
                          ? <img src={normCover(j.cover_url)} alt={j.titulo} />
                          : <div className="up-fav-placeholder">{j.titulo?.[0]}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}

      </div>
      <LoginModal onLogin={(u) => setCurrentUser(u)} />
    </div>
  );
}
