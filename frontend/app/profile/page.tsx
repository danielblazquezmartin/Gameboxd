"use client";

import { useEffect, useState } from "react";
import Navbar from "@/componentes/BarNav/BarNav";
import "./page.css";

type Tab = "profile" | "diary" | "lists" | "watchlist";
type PickerTab = "resenas" | "buscar";

interface JuegoFav { igdb_id: string; titulo: string; cover_url: string; }

// ── Half-star display (read-only) ──────────────────────────────────────
function HalfStarDisplay({ rating }: { rating: number }) {
  return (
    <div className="stars-display">
      {[1, 2, 3, 4, 5].map((s) => {
        const full = rating >= s;
        const half = !full && rating >= s - 0.5;
        return (
          <span key={s} className="star-wrap">
            <span className="star-bg">★</span>
            <span className="star-fg" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

// ── Interactive half-star rating ───────────────────────────────────────
function InteractiveStars({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hov, setHov] = useState<number | null>(null);
  const disp = hov ?? value;
  const getV = (e: React.MouseEvent<HTMLSpanElement>, s: number) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientX - r.left < r.width / 2 ? s - 0.5 : s;
  };
  return (
    <div className="star-editor" onMouseLeave={() => setHov(null)}>
      {[1, 2, 3, 4, 5].map((s) => {
        const full = disp >= s; const half = !full && disp >= s - 0.5;
        return (
          <span key={s} className="star-wrap-lg" onMouseMove={(e) => setHov(getV(e, s))} onClick={(e) => onChange(getV(e, s))}>
            <span className="star-bg">★</span>
            <span className="star-fg" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("profile");

  const [resenas, setResenas] = useState<any[]>([]);
  const [favoritosDestacados, setFavoritosDestacados] = useState<(JuegoFav | null)[]>([null, null, null, null]);
  const [estadisticas, setEstadisticas] = useState<any>(null);
  const [pendientes, setPendientes] = useState<any[]>([]);
  const [listas, setListas] = useState<any[]>([]);

  // Editar perfil
  const [editMode, setEditMode] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const [fotoPreview, setFotoPreview] = useState("");
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);

  // Picker favoritos
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<PickerTab>("resenas");
  const [seleccionTemp, setSeleccionTemp] = useState<JuegoFav[]>([]);
  const [busquedaQuery, setBusquedaQuery] = useState("");
  const [busquedaResultados, setBusquedaResultados] = useState<any[]>([]);
  const [busquedaCargando, setBusquedaCargando] = useState(false);
  const [guardandoFavs, setGuardandoFavs] = useState(false);

  // Histograma
  const [hoveredBar, setHoveredBar] = useState<number | null>(null);
  const [filtroEstrellas, setFiltroEstrellas] = useState<number | null>(null);

  // Editar/eliminar reseña
  const [editReviewOpen, setEditReviewOpen] = useState(false);
  const [editingReview, setEditingReview] = useState<any>(null);
  const [editPuntuacion, setEditPuntuacion] = useState(0);
  const [editTexto, setEditTexto] = useState("");
  const [editFecha, setEditFecha] = useState("");
  const [guardandoResena, setGuardandoResena] = useState(false);

  // Listas
  const [listaActiva, setListaActiva] = useState<any | null>(null);
  const [listaJuegos, setListaJuegos] = useState<any[]>([]);
  const [listaModalOpen, setListaModalOpen] = useState(false); // crear/editar
  const [editandoLista, setEditandoLista] = useState<any | null>(null);
  const [listaNombre, setListaNombre] = useState("");
  const [listaDesc, setListaDesc] = useState("");
  const [guardandoLista, setGuardandoLista] = useState(false);
  const [addJuegoOpen, setAddJuegoOpen] = useState(false);
  const [addQuery, setAddQuery] = useState("");
  const [addResultados, setAddResultados] = useState<any[]>([]);
  const [addCargando, setAddCargando] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("user");
    if (saved) {
      try {
        const u = JSON.parse(saved);
        setUser(u);
        setEditUsername(u.username);
        setFotoPreview(u.foto_perfil || "");
        cargarDatos(u.id);
      } catch (e) { console.error(e); }
    }
    setLoading(false);
  }, []);

  const cargarDatos = async (uid: string) => {
    const [rRes, fRes, sRes, pRes, lRes] = await Promise.all([
      fetch(`http://localhost:4000/api/resenas/usuario/${uid}`),
      fetch(`http://localhost:4000/api/usuario/${uid}/favoritos-destacados`),
      fetch(`http://localhost:4000/api/usuario/${uid}/estadisticas`),
      fetch(`http://localhost:4000/api/pendientes/${uid}`),
      fetch(`http://localhost:4000/api/listas/usuario/${uid}`),
    ]);
    if (rRes.ok) setResenas(await rRes.json());
    if (fRes.ok) {
      const data: JuegoFav[] = await fRes.json();
      const slots: (JuegoFav | null)[] = [null, null, null, null];
      data.forEach((j, i) => { if (i < 4) slots[i] = j; });
      setFavoritosDestacados(slots);
    }
    if (sRes.ok) setEstadisticas(await sRes.json());
    if (pRes.ok) setPendientes(await pRes.json());
    if (lRes.ok) setListas(await lRes.json());
  };

  // ── Editar perfil ──────────────────────────────────────────────────
  const guardarCambiosPerfil = async () => {
    if (!editUsername.trim()) { alert("El nombre no puede estar vacío"); return; }
    setGuardandoPerfil(true);
    try {
      const res = await fetch(`http://localhost:4000/api/usuario/${user.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: editUsername.trim(), foto_perfil: fotoPreview }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      const upd = data.usuario || { ...user, username: editUsername.trim(), foto_perfil: fotoPreview };
      setUser(upd); localStorage.setItem("user", JSON.stringify(upd)); setEditMode(false);
    } catch { alert("Error al actualizar perfil"); } finally { setGuardandoPerfil(false); }
  };

  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { alert("Máximo 2 MB"); return; }
    const reader = new FileReader();
    reader.onload = (ev) => setFotoPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  // ── Picker favoritos ───────────────────────────────────────────────
  const abrirPicker = () => {
    setSeleccionTemp(favoritosDestacados.filter(Boolean) as JuegoFav[]);
    setPickerTab("resenas"); setBusquedaQuery(""); setBusquedaResultados([]); setPickerOpen(true);
  };

  const toggleSeleccion = (j: JuegoFav) => setSeleccionTemp((prev) => {
    const idx = prev.findIndex((x) => x.igdb_id === j.igdb_id);
    if (idx !== -1) return prev.filter((_, i) => i !== idx);
    if (prev.length >= 4) return prev;
    return [...prev, j];
  });

  const buscarJuegosGlobal = async () => {
    if (!busquedaQuery.trim()) return;
    setBusquedaCargando(true);
    try {
      const res = await fetch(`http://localhost:4000/api/buscar/${encodeURIComponent(busquedaQuery.trim())}`);
      if (res.ok) setBusquedaResultados(await res.json());
    } finally { setBusquedaCargando(false); }
  };

  const guardarFavoritos = async () => {
    setGuardandoFavs(true);
    try {
      const res = await fetch(`http://localhost:4000/api/usuario/${user.id}/favoritos-destacados`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favoritos: seleccionTemp }),
      });
      if (!res.ok) throw new Error();
      const slots: (JuegoFav | null)[] = [null, null, null, null];
      seleccionTemp.forEach((j, i) => { slots[i] = j; });
      setFavoritosDestacados(slots); setPickerOpen(false);
    } catch { alert("Error al guardar favoritos"); } finally { setGuardandoFavs(false); }
  };

  // ── Editar/eliminar reseña ─────────────────────────────────────────
  const abrirEditarResena = (r: any) => {
    setEditingReview(r); setEditPuntuacion(r.puntuacion); setEditTexto(r.resena || "");
    try { setEditFecha(new Date(r.fecha_creada).toISOString().split("T")[0]); } catch { setEditFecha(""); }
    setEditReviewOpen(true);
  };

  const guardarEdicionResena = async () => {
    if (editPuntuacion === 0) { alert("Selecciona puntuación"); return; }
    if (editTexto.trim().length > 0 && editTexto.trim().length < 30) { alert("Mínimo 30 caracteres o deja vacío"); return; }
    setGuardandoResena(true);
    try {
      const res = await fetch(`http://localhost:4000/api/resenas/${user.id}/${editingReview.juego_id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ puntuacion: editPuntuacion, resena: editTexto.trim(), fecha: editFecha }),
      });
      if (!res.ok) throw new Error();
      setResenas((prev) => prev.map((r) =>
        r.juego_id === editingReview.juego_id
          ? { ...r, puntuacion: editPuntuacion, resena: editTexto.trim(), fecha_creada: editFecha } : r
      ));
      setEditReviewOpen(false);
    } catch { alert("Error al guardar"); } finally { setGuardandoResena(false); }
  };

  const eliminarResena = async (r: any) => {
    if (!confirm(`¿Eliminar la valoración de "${r.titulo}"?`)) return;
    try {
      const res = await fetch(`http://localhost:4000/api/resenas/${user.id}/${r.juego_id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setResenas((prev) => prev.filter((x) => x.juego_id !== r.juego_id));
    } catch { alert("Error al eliminar"); }
  };

  // ── Pendientes ─────────────────────────────────────────────────────
  const eliminarPendiente = async (igdb_id: string) => {
    try {
      await fetch(`http://localhost:4000/api/pendientes/${user.id}/${igdb_id}`, { method: "DELETE" });
      setPendientes((prev) => prev.filter((p) => String(p.igdb_id) !== String(igdb_id)));
    } catch { alert("Error al eliminar pendiente"); }
  };

  // ── Listas ─────────────────────────────────────────────────────────
  const abrirCrearLista = () => { setEditandoLista(null); setListaNombre(""); setListaDesc(""); setListaModalOpen(true); };
  const abrirEditarLista = (lista: any) => { setEditandoLista(lista); setListaNombre(lista.nombre); setListaDesc(lista.descripcion || ""); setListaModalOpen(true); };

  const guardarLista = async () => {
    if (!listaNombre.trim()) { alert("El nombre es obligatorio"); return; }
    setGuardandoLista(true);
    try {
      if (editandoLista) {
        await fetch(`http://localhost:4000/api/listas/${editandoLista.id}`, {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre: listaNombre.trim(), descripcion: listaDesc.trim() }),
        });
        setListas((prev) => prev.map((l) => l.id === editandoLista.id ? { ...l, nombre: listaNombre.trim(), descripcion: listaDesc.trim() } : l));
        if (listaActiva?.id === editandoLista.id) setListaActiva((p: any) => ({ ...p, nombre: listaNombre.trim(), descripcion: listaDesc.trim() }));
      } else {
        const res = await fetch("http://localhost:4000/api/listas", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ usuario_id: user.id, nombre: listaNombre.trim(), descripcion: listaDesc.trim() }),
        });
        const data = await res.json();
        setListas((prev) => [{ id: data.id, nombre: listaNombre.trim(), descripcion: listaDesc.trim(), juegos_count: 0 }, ...prev]);
      }
      setListaModalOpen(false);
    } catch { alert("Error al guardar lista"); } finally { setGuardandoLista(false); }
  };

  const eliminarLista = async (listaId: number) => {
    if (!confirm("¿Eliminar esta lista?")) return;
    try {
      await fetch(`http://localhost:4000/api/listas/${listaId}`, { method: "DELETE" });
      setListas((prev) => prev.filter((l) => l.id !== listaId));
      if (listaActiva?.id === listaId) setListaActiva(null);
    } catch { alert("Error al eliminar lista"); }
  };

  const abrirLista = async (lista: any) => {
    setListaActiva(lista); setAddJuegoOpen(false); setAddQuery(""); setAddResultados([]);
    try {
      const res = await fetch(`http://localhost:4000/api/listas/${lista.id}/juegos`);
      if (res.ok) setListaJuegos(await res.json());
    } catch { setListaJuegos([]); }
  };

  const eliminarDeLista = async (igdbId: string) => {
    try {
      await fetch(`http://localhost:4000/api/listas/${listaActiva.id}/juegos/${igdbId}`, { method: "DELETE" });
      setListaJuegos((prev) => prev.filter((j) => String(j.igdb_id) !== igdbId));
      setListas((prev) => prev.map((l) => l.id === listaActiva.id ? { ...l, juegos_count: l.juegos_count - 1 } : l));
    } catch { alert("Error al eliminar juego de la lista"); }
  };

  const buscarParaLista = async () => {
    if (!addQuery.trim()) return;
    setAddCargando(true);
    try {
      const res = await fetch(`http://localhost:4000/api/buscar/${encodeURIComponent(addQuery.trim())}`);
      if (res.ok) setAddResultados(await res.json());
    } finally { setAddCargando(false); }
  };

  const añadirALista = async (juego: any) => {
    const igdbId = String(juego.igdb_id ?? juego.id);
    const titulo = juego.titulo ?? juego.name ?? "";
    const coverUrl = juego.cover_url || juego.cover?.url?.replace("t_thumb", "t_cover_big") || "";
    const jf = { igdb_id: igdbId, titulo, cover_url: coverUrl };
    const yaEsta = listaJuegos.some((j) => String(j.igdb_id) === jf.igdb_id);
    if (yaEsta) return;
    try {
      await fetch(`http://localhost:4000/api/listas/${listaActiva.id}/juegos`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(jf),
      });
      setListaJuegos((prev) => [...prev, jf]);
      setListas((prev) => prev.map((l) => l.id === listaActiva.id ? { ...l, juegos_count: l.juegos_count + 1 } : l));
    } catch { alert("Error al añadir juego"); }
  };

  // ── Histograma ─────────────────────────────────────────────────────
  const clickHistograma = (star: number) => {
    setFiltroEstrellas(filtroEstrellas === star ? null : star);
    setActiveTab("diary");
  };

  // ── Helpers ────────────────────────────────────────────────────────
  const getInitials = (name: string) => name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  const avatarColor = (name: string) => ["#22c55e", "#3b82f6", "#8b5cf6", "#f59e0b", "#ec4899"][name.charCodeAt(0) % 5];

  const histogramData = [1, 2, 3, 4, 5].map((star) => ({
    star, count: resenas.filter((r) => Math.round(r.puntuacion) === star).length,
  }));
  const maxCount = Math.max(...histogramData.map((h) => h.count), 1);

  const resenasConTexto = resenas.filter((r) => r.resena && r.resena.trim().length > 0);
  const resenasFiltradas = filtroEstrellas !== null
    ? resenasConTexto.filter((r) => Math.round(r.puntuacion) === filtroEstrellas)
    : resenasConTexto;

  const recentActivity = resenas.slice(0, 4);
  const sugeridos: JuegoFav[] = resenas.map((r) => ({ igdb_id: String(r.igdb_id), titulo: r.titulo, cover_url: r.cover_url || "" }));

  const TAB_LABELS: Record<Tab, string> = { profile: "Perfil", diary: "Reseñas", lists: "Listas", watchlist: "Pendientes" };

  if (loading) return <div className="profile-page"><Navbar /><div className="profile-loading">Cargando...</div></div>;
  if (!user) return <div className="profile-page"><Navbar /><div className="profile-loading">Debes iniciar sesión.</div></div>;

  return (
    <div className="profile-page">
      <Navbar />

      {/* HEADER */}
      <div className="profile-header-section">
        <div className="profile-avatar" style={{ backgroundColor: fotoPreview ? "transparent" : avatarColor(user.username) }}>
          {fotoPreview ? <img src={fotoPreview} alt={user.username} /> : <span className="avatar-initials">{getInitials(user.username)}</span>}
        </div>
        <h1 className="profile-username">{user.username}</h1>
        <div className="profile-stats-row">
          <div className="profile-stat"><span className="stat-number">{estadisticas?.totalResenas ?? 0}</span><span className="stat-label">Valoraciones</span></div>
          <div className="stat-divider" />
          <div className="profile-stat"><span className="stat-number">{resenasConTexto.length}</span><span className="stat-label">Reseñas</span></div>
          <div className="stat-divider" />
          <div className="profile-stat"><span className="stat-number">{estadisticas?.promedio ? Number(estadisticas.promedio).toFixed(1) : "—"}</span><span className="stat-label">Promedio</span></div>
        </div>
        <button className="edit-profile-btn" onClick={() => setEditMode(true)}>Editar Perfil</button>
      </div>

      {/* TABS */}
      <div className="profile-tabs">
        {(Object.keys(TAB_LABELS) as Tab[]).map((tab) => (
          <button key={tab} className={`profile-tab ${activeTab === tab ? "active" : ""}`} onClick={() => setActiveTab(tab)}>
            {TAB_LABELS[tab]}
            {tab === "diary" && filtroEstrellas !== null && <span className="tab-filter-dot" />}
            {tab === "watchlist" && pendientes.length > 0 && <span className="tab-count">{pendientes.length}</span>}
          </button>
        ))}
      </div>

      <div className="profile-content">

        {/* ─── PERFIL ─────────────────────────────────────────────── */}
        {activeTab === "profile" && (
          <>
            <section className="lb-section">
              <div className="lb-section-header">
                <h2 className="lb-section-title">Favoritos</h2>
                <button className="edit-favs-btn" onClick={abrirPicker}>Editar</button>
              </div>
              <div className="favorites-row">
                {favoritosDestacados.map((j, i) =>
                  j ? (
                    <div key={j.igdb_id} className="fav-card" title={j.titulo} onClick={abrirPicker}>
                      <img src={j.cover_url || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                    </div>
                  ) : (
                    <div key={i} className="fav-card fav-card--empty" onClick={abrirPicker}><span>+</span></div>
                  )
                )}
              </div>
            </section>

            {recentActivity.length > 0 && (
              <section className="lb-section">
                <h2 className="lb-section-title">Actividad Reciente</h2>
                <div className="activity-row">
                  {recentActivity.map((r) => (
                    <div key={r.id} className="activity-card" onClick={() => abrirEditarResena(r)}>
                      <div className="activity-cover">
                        <img src={r.cover_url || "https://via.placeholder.com/100x150"} alt={r.titulo} />
                        <div className="activity-edit-overlay">✏</div>
                      </div>
                      <div className="activity-meta">
                        <HalfStarDisplay rating={r.puntuacion} />
                        {r.resena && r.resena.trim().length > 0 && <span className="activity-review-icon">≡</span>}
                      </div>
                    </div>
                  ))}
                </div>
                {resenasConTexto.length > 0 && (
                  <button className="more-activity-btn" onClick={() => setActiveTab("diary")}>Más actividad <span>›</span></button>
                )}
              </section>
            )}

            {resenas.length > 0 && (
              <section className="lb-section histogram-section">
                <div className="histogram">
                  {histogramData.map(({ star, count }) => (
                    <div
                      key={star}
                      className={`histogram-bar-wrap ${filtroEstrellas === star ? "active-filter" : ""}`}
                      onMouseEnter={() => setHoveredBar(star)}
                      onMouseLeave={() => setHoveredBar(null)}
                      onClick={() => clickHistograma(star)}
                    >
                      {hoveredBar === star && (
                        <div className="histogram-tooltip">{count} {count === 1 ? "val." : "vals."}</div>
                      )}
                      <div className="histogram-bar" style={{ height: `${Math.max((count / maxCount) * 60, count > 0 ? 4 : 0)}px` }} />
                    </div>
                  ))}
                </div>
                <div className="histogram-labels">
                  <span className="hist-star">★</span>
                  <div className="hist-line" />
                  <span className="hist-star">★★★★★</span>
                </div>
                {filtroEstrellas !== null && (
                  <p className="histogram-hint">
                    Filtrando {"★".repeat(filtroEstrellas)} en Reseñas
                    <button className="clear-filter-inline" onClick={() => setFiltroEstrellas(null)}>Quitar filtro</button>
                  </p>
                )}
              </section>
            )}
          </>
        )}

        {/* ─── RESEÑAS ─────────────────────────────────────────────── */}
        {activeTab === "diary" && (
          <section className="lb-section">
            <div className="lb-section-header">
              <h2 className="lb-section-title">Mis Reseñas</h2>
              {filtroEstrellas !== null && (
                <div className="diary-filter-badge">
                  {"★".repeat(filtroEstrellas)}
                  <button onClick={() => setFiltroEstrellas(null)}>✕</button>
                </div>
              )}
            </div>
            {resenasFiltradas.length === 0 ? (
              <p className="empty-msg">{filtroEstrellas !== null ? `No hay reseñas con ${filtroEstrellas} estrellas.` : "Aún no has escrito reseñas."}</p>
            ) : (
              <div className="resenas-list">
                {resenasFiltradas.map((r) => (
                  <div key={r.id} className="resena-card">
                    <img src={r.cover_url || "https://via.placeholder.com/100x150"} alt={r.titulo} className="resena-cover" />
                    <div className="resena-body">
                      <h3 className="resena-titulo">{r.titulo}</h3>
                      <div className="resena-rating">
                        <HalfStarDisplay rating={r.puntuacion} />
                        <span className="rating-num">{r.puntuacion}★</span>
                        <span className="review-badge">≡</span>
                      </div>
                      <p className="resena-texto">{r.resena}</p>
                      <div className="resena-footer-row">
                        <span className="resena-fecha">{new Date(r.fecha_creada).toLocaleDateString("es-ES")}</span>
                        <div className="resena-actions">
                          <button className="resena-action-btn" onClick={() => abrirEditarResena(r)}>✏ Editar</button>
                          <button className="resena-action-btn danger" onClick={() => eliminarResena(r)}>✕ Eliminar</button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ─── LISTAS ───────────────────────────────────────────────── */}
        {activeTab === "lists" && (
          <section className="lb-section">
            {listaActiva ? (
              /* Detalle de lista */
              <>
                <div className="lb-section-header">
                  <h2 className="lb-section-title" style={{ marginBottom: 0 }}>Mis Listas</h2>
                  <div className="lista-detail-actions">
                    <button className="edit-favs-btn" onClick={() => abrirEditarLista(listaActiva)}>✏ Editar</button>
                    <button className="edit-favs-btn danger-btn" onClick={() => eliminarLista(listaActiva.id)}>✕</button>
                  </div>
                </div>
                <h2 className="lista-detail-title">{listaActiva.nombre}</h2>
                {listaActiva.descripcion && <p className="lista-desc">{listaActiva.descripcion}</p>}

                {/* Panel para añadir juegos */}
                {addJuegoOpen ? (
                  <div className="add-juego-panel">
                    <div className="picker-search-row">
                      <input
                        className="picker-search-input" type="text" placeholder="Buscar juego..." value={addQuery}
                        onChange={(e) => { setAddQuery(e.target.value); if (!e.target.value.trim()) setAddResultados([]); }}
                        onKeyDown={(e) => e.key === "Enter" && buscarParaLista()} autoFocus
                      />
                      <button className="picker-search-btn" onClick={buscarParaLista} disabled={addCargando}>{addCargando ? "..." : "Buscar"}</button>
                      <button className="picker-search-btn picker-search-btn--ghost" onClick={() => { setAddJuegoOpen(false); setAddResultados([]); setAddQuery(""); }}>✕</button>
                    </div>

                    {addResultados.length > 0 ? (
                      <>
                        <p className="add-juego-label">Resultados</p>
                        <div className="picker-grid add-juego-grid">
                          {addResultados.map((j) => {
                            const yaEsta = listaJuegos.some((x) => String(x.igdb_id) === String(j.id));
                            return (
                              <div key={j.id} className={`picker-game ${yaEsta ? "selected" : ""}`} onClick={() => !yaEsta && añadirALista(j)} title={j.name}>
                                <img src={j.cover?.url?.replace("t_thumb", "t_cover_big") || "https://via.placeholder.com/200x300"} alt={j.name} />
                                {yaEsta && <div className="picker-badge">✓</div>}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="add-juego-label">Sugerencias</p>
                        {sugeridos.length === 0 ? (
                          <p className="picker-empty">Valora juegos para ver sugerencias aquí.</p>
                        ) : (
                          <div className="picker-grid add-juego-grid">
                            {sugeridos.map((j) => {
                              const yaEsta = listaJuegos.some((x) => String(x.igdb_id) === j.igdb_id);
                              return (
                                <div
                                  key={j.igdb_id}
                                  className={`picker-game ${yaEsta ? "selected" : ""}`}
                                  onClick={() => !yaEsta && añadirALista(j)}
                                  title={j.titulo}
                                >
                                  <img src={j.cover_url || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                                  {yaEsta && <div className="picker-badge">✓</div>}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}

                    <button className="add-juego-confirmar" onClick={() => { setAddJuegoOpen(false); setAddResultados([]); setAddQuery(""); }}>
                      Confirmar
                    </button>
                  </div>
                ) : (
                  <button className="edit-favs-btn" style={{ marginBottom: "1rem" }} onClick={() => setAddJuegoOpen(true)}>+ Añadir juego</button>
                )}

                {listaJuegos.length === 0 ? (
                  <p className="empty-msg">Lista vacía. Añade juegos con el buscador.</p>
                ) : (
                  <div className="picker-grid">
                    {listaJuegos.map((j) => (
                      <div key={j.igdb_id} className="picker-game lista-game" title={j.titulo}>
                        <img src={j.cover_url || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                        <button className="slot-remove" onClick={() => eliminarDeLista(String(j.igdb_id))}>✕</button>
                      </div>
                    ))}
                  </div>
                )}

                <button className="aceptar-btn" onClick={() => setListaActiva(null)}>
                  Aceptar
                </button>
              </>
            ) : (
              /* Vista de listas */
              <>
                <div className="lb-section-header">
                  <h2 className="lb-section-title">Mis Listas</h2>
                  <button className="edit-favs-btn" onClick={abrirCrearLista}>+ Nueva</button>
                </div>
                {listas.length === 0 ? (
                  <p className="empty-msg">Aún no tienes listas. ¡Crea una!</p>
                ) : (
                  <div className="listas-grid">
                    {listas.map((lista) => (
                      <div key={lista.id} className="lista-card" onClick={() => abrirLista(lista)}>
                        <div className="lista-preview-text">
                          <h3 className="lista-nombre">{lista.nombre}</h3>
                          {lista.descripcion && <p className="lista-desc-preview">{lista.descripcion}</p>}
                          <span className="lista-count">{lista.juegos_count} juego{lista.juegos_count !== 1 ? "s" : ""}</span>
                        </div>
                        <span className="lista-arrow">›</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* ─── PENDIENTES ───────────────────────────────────────────── */}
        {activeTab === "watchlist" && (
          <section className="lb-section">
            <h2 className="lb-section-title">Pendientes</h2>
            {pendientes.length === 0 ? (
              <p className="empty-msg">No tienes juegos pendientes. Añádelos desde Descubrir.</p>
            ) : (
              <div className="picker-grid">
                {pendientes.map((p) => (
                  <div key={p.igdb_id} className="picker-game pendiente-card" title={p.titulo}>
                    <img src={p.cover_url || "https://via.placeholder.com/200x300"} alt={p.titulo} />
                    <button className="slot-remove" onClick={() => eliminarPendiente(String(p.igdb_id))}>✕</button>
                    <div className="pendiente-title">{p.titulo}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* ===== PICKER FAVORITOS ===== */}
      {pickerOpen && (
        <div className="modal-overlay" onClick={() => setPickerOpen(false)}>
          <div className="picker-modal" onClick={(e) => e.stopPropagation()}>
            <div className="picker-header">
              <h2>Elegir Favoritos</h2>
              <button className="close-btn" onClick={() => setPickerOpen(false)}>✕</button>
            </div>
            <div className="picker-slots">
              {[0, 1, 2, 3].map((i) => {
                const j = seleccionTemp[i];
                return (
                  <div key={i} className={`picker-slot ${j ? "filled" : ""}`}>
                    {j ? (<><img src={j.cover_url || "https://via.placeholder.com/200x300"} alt={j.titulo} /><button className="slot-remove" onClick={() => toggleSeleccion(j)}>✕</button></>) : <span className="slot-empty-num">{i + 1}</span>}
                  </div>
                );
              })}
            </div>
            <p className="picker-count">{seleccionTemp.length}/4 seleccionados</p>
            <div className="picker-tabs-nav">
              <button className={`picker-tab-btn ${pickerTab === "resenas" ? "active" : ""}`} onClick={() => setPickerTab("resenas")}>Mis valoraciones</button>
              <button className={`picker-tab-btn ${pickerTab === "buscar" ? "active" : ""}`} onClick={() => setPickerTab("buscar")}>Buscar juego</button>
            </div>
            <div className="picker-body">
              {pickerTab === "resenas" && (
                sugeridos.length === 0 ? <p className="picker-empty">Aún no tienes valoraciones.</p> : (
                  <div className="picker-grid">
                    {sugeridos.map((j) => {
                      const isSel = seleccionTemp.some((x) => x.igdb_id === j.igdb_id);
                      const idx = seleccionTemp.findIndex((x) => x.igdb_id === j.igdb_id);
                      const dis = !isSel && seleccionTemp.length >= 4;
                      return (
                        <div key={j.igdb_id} className={`picker-game ${isSel ? "selected" : ""} ${dis ? "disabled" : ""}`} onClick={() => !dis && toggleSeleccion(j)} title={j.titulo}>
                          <img src={j.cover_url || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                          {isSel && <div className="picker-badge">{idx + 1}</div>}
                        </div>
                      );
                    })}
                  </div>
                )
              )}
              {pickerTab === "buscar" && (
                <div className="picker-search-wrap">
                  <div className="picker-search-row">
                    <input className="picker-search-input" type="text" placeholder="Nombre del juego..." value={busquedaQuery} onChange={(e) => setBusquedaQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscarJuegosGlobal()} autoFocus />
                    <button className="picker-search-btn" onClick={buscarJuegosGlobal} disabled={busquedaCargando}>{busquedaCargando ? "..." : "Buscar"}</button>
                  </div>
                  {busquedaResultados.length > 0 && (
                    <div className="picker-grid">
                      {busquedaResultados.map((j) => {
                        const jf: JuegoFav = { igdb_id: String(j.id), titulo: j.name, cover_url: j.cover?.url?.replace("t_thumb", "t_cover_big") || "" };
                        const isSel = seleccionTemp.some((x) => x.igdb_id === jf.igdb_id);
                        const idx = seleccionTemp.findIndex((x) => x.igdb_id === jf.igdb_id);
                        const dis = !isSel && seleccionTemp.length >= 4;
                        return (
                          <div key={jf.igdb_id} className={`picker-game ${isSel ? "selected" : ""} ${dis ? "disabled" : ""}`} onClick={() => !dis && toggleSeleccion(jf)} title={jf.titulo}>
                            <img src={jf.cover_url || "https://via.placeholder.com/200x300"} alt={jf.titulo} />
                            {isSel && <div className="picker-badge">{idx + 1}</div>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {busquedaResultados.length === 0 && !busquedaCargando && <p className="picker-empty">Escribe y pulsa Buscar.</p>}
                </div>
              )}
            </div>
            <button className="picker-save-btn" onClick={guardarFavoritos} disabled={guardandoFavs}>{guardandoFavs ? "Guardando..." : "Guardar Favoritos"}</button>
          </div>
        </div>
      )}

      {/* ===== MODAL EDITAR RESEÑA ===== */}
      {editReviewOpen && editingReview && (
        <div className="modal-overlay" onClick={() => setEditReviewOpen(false)}>
          <div className="modal-edit-perfil" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setEditReviewOpen(false)}>✕</button>
            <h2>Editar Valoración</h2>
            <p className="edit-review-game">{editingReview.titulo}</p>
            <div className="edit-form">
              <div className="form-group">
                <label>Puntuación {editPuntuacion > 0 && <span className="rating-label-val">{editPuntuacion}★</span>}</label>
                <InteractiveStars value={editPuntuacion} onChange={setEditPuntuacion} />
              </div>
              <div className="form-group">
                <label>Reseña <span className="optional">(opcional — mín. 30 caracteres si escribes)</span></label>
                <textarea className="form-textarea" value={editTexto} onChange={(e) => setEditTexto(e.target.value)} placeholder="Deja vacío para solo puntuar..." rows={4} />
                {editTexto.trim().length > 0 && editTexto.trim().length < 30 && <p className="field-hint">Mínimo 30 caracteres o deja vacío</p>}
              </div>
              <div className="form-group">
                <label>Fecha</label>
                <input type="date" className="form-date" value={editFecha} onChange={(e) => setEditFecha(e.target.value)} />
              </div>
              <div className="edit-actions">
                <button className="save-btn" onClick={guardarEdicionResena} disabled={guardandoResena || (editTexto.trim().length > 0 && editTexto.trim().length < 30)}>
                  {guardandoResena ? "Guardando..." : "Guardar"}
                </button>
                <button className="delete-review-btn" onClick={() => { setEditReviewOpen(false); eliminarResena(editingReview); }}>Eliminar valoración</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL CREAR/EDITAR LISTA ===== */}
      {listaModalOpen && (
        <div className="modal-overlay" onClick={() => setListaModalOpen(false)}>
          <div className="modal-edit-perfil" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setListaModalOpen(false)}>✕</button>
            <h2>{editandoLista ? "Editar Lista" : "Nueva Lista"}</h2>
            <div className="edit-form">
              <div className="form-group">
                <label>Nombre</label>
                <input type="text" value={listaNombre} onChange={(e) => setListaNombre(e.target.value)} placeholder="Nombre de la lista" />
              </div>
              <div className="form-group">
                <label>Descripción <span className="optional">(opcional)</span></label>
                <textarea className="form-textarea" value={listaDesc} onChange={(e) => setListaDesc(e.target.value)} placeholder="Describe tu lista..." rows={3} />
              </div>
              <button className="save-btn" onClick={guardarLista} disabled={guardandoLista}>
                {guardandoLista ? "Guardando..." : editandoLista ? "Guardar Cambios" : "Crear Lista"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== MODAL EDITAR PERFIL ===== */}
      {editMode && (
        <div className="modal-overlay" onClick={() => setEditMode(false)}>
          <div className="modal-edit-perfil" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setEditMode(false)}>✕</button>
            <h2>Editar Perfil</h2>
            <div className="edit-form">
              <div className="form-group">
                <label>Nombre de Usuario</label>
                <input type="text" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} placeholder="Tu nombre de usuario" />
              </div>
              <div className="form-group">
                <label>Foto de Perfil</label>
                <div className="foto-upload">
                  {fotoPreview && <img src={fotoPreview} alt="Preview" className="foto-preview" />}
                  <input type="file" accept="image/*" onChange={handleFotoChange} className="file-input" />
                  <p className="foto-hint">Máximo 2 MB</p>
                </div>
              </div>
              <button className="save-btn" onClick={guardarCambiosPerfil} disabled={guardandoPerfil}>
                {guardandoPerfil ? "Guardando..." : "Guardar Cambios"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
