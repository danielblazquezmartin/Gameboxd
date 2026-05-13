// Página del perfil propio (ruta /perfil).
// Carga en paralelo: reseñas, favoritos destacados, estadísticas, pendientes y listas.
// Permite editar perfil (foto + nombre), reseñas, favoritos destacados y gestionar listas.
"use client";

import { useEffect, useState } from "react";
import Navbar from "@/componentes/BarNav/BarNav";
import PendienteCard from "@/componentes/pendientes/PendienteCard";
import { aviso, avisoConfirm } from "@/lib/aviso";
import { normalizarPortada } from "@/lib/api";
import "./page.css";

type Pestana = "perfil" | "diario" | "listas" | "pendientes";
type PestanaSelectorFav = "resenas" | "buscar";

interface JuegoFav { igdb_id: string; titulo: string; cover_url: string; }

// Muestra una puntuación de 0–5 como estrellas con soporte de medias estrellas
function MostrarEstrellas({ rating }: { rating: number }) {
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

// Selector interactivo de puntuación con soporte de medias estrellas.
// El valor se determina por la mitad en la que se hace click dentro de cada estrella.
function EstrellasInteractivas({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [resaltado, setResaltado] = useState<number | null>(null);
  const muestra = resaltado ?? value;
  const calcularValor = (e: React.MouseEvent<HTMLSpanElement>, s: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientX - rect.left < rect.width / 2 ? s - 0.5 : s;
  };
  return (
    <div className="star-editor" onMouseLeave={() => setResaltado(null)}>
      {[1, 2, 3, 4, 5].map((s) => {
        const full = muestra >= s; const half = !full && muestra >= s - 0.5;
        return (
          <span key={s} className="star-wrap-lg" onMouseMove={(e) => setResaltado(calcularValor(e, s))} onClick={(e) => onChange(calcularValor(e, s))}>
            <span className="star-bg">★</span>
            <span className="star-fg" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function PaginaPerfil() {
  const [usuario, setUsuario] = useState<any>(null);
  const [cargando, setCargando] = useState(true);
  const [pestanaActiva, setPestanaActiva] = useState<Pestana>("perfil");

  const [resenas, setResenas] = useState<any[]>([]);
  const [favoritosDestacados, setFavoritosDestacados] = useState<(JuegoFav | null)[]>([null, null, null, null]);
  const [estadisticas, setEstadisticas] = useState<any>(null);
  const [pendientes, setPendientes] = useState<any[]>([]);
  const [listas, setListas] = useState<any[]>([]);

  const [modoEdicion, setModoEdicion] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const [previewFoto, setPreviewFoto] = useState("");
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);

  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [pestanaSelector, setPestanaSelector] = useState<PestanaSelectorFav>("resenas");
  const [seleccionTemp, setSeleccionTemp] = useState<JuegoFav[]>([]);
  const [queryBusqueda, setQueryBusqueda] = useState("");
  const [resultadosBusqueda, setResultadosBusqueda] = useState<any[]>([]);
  const [cargandoBusqueda, setCargandoBusqueda] = useState(false);
  const [guardandoFavoritos, setGuardandoFavoritos] = useState(false);

  const [barraHovered, setBarraHovered] = useState<number | null>(null);
  const [filtroEstrellas, setFiltroEstrellas] = useState<number | null>(null);

  const [edicionResenaAbierta, setEdicionResenaAbierta] = useState(false);
  const [resenaEditando, setResenaEditando] = useState<any>(null);
  const [editPuntuacion, setEditPuntuacion] = useState(0);
  const [editTexto, setEditTexto] = useState("");
  const [editFecha, setEditFecha] = useState("");
  const [guardandoResena, setGuardandoResena] = useState(false);

  const [listaActiva, setListaActiva] = useState<any | null>(null);
  const [listaJuegos, setListaJuegos] = useState<any[]>([]);
  const [modalListaAbierto, setModalListaAbierto] = useState(false);
  const [editandoLista, setEditandoLista] = useState<any | null>(null);
  const [listaNombre, setListaNombre] = useState("");
  const [listaDesc, setListaDesc] = useState("");
  const [guardandoLista, setGuardandoLista] = useState(false);
  const [añadirJuegoAbierto, setAñadirJuegoAbierto] = useState(false);
  const [queryAñadir, setQueryAñadir] = useState("");
  const [resultadosAñadir, setResultadosAñadir] = useState<any[]>([]);
  const [cargandoAñadir, setCargandoAñadir] = useState(false);

  useEffect(() => {
    const guardado = localStorage.getItem("user");
    if (guardado) {
      try {
        const u = JSON.parse(guardado);
        setUsuario(u);
        setEditUsername(u.username);
        setPreviewFoto(u.foto_perfil || "");
        cargarDatos(u.id);
      } catch (e) { console.error(e); }
    }
    setCargando(false);
  }, []);

  // Carga todos los datos del perfil en paralelo para minimizar el tiempo de espera
  const cargarDatos = async (uid: string) => {
    const [rRes, fRes, sRes, pRes, lRes] = await Promise.all([
      fetch(`/api/resenas/usuario/${uid}`),
      fetch(`/api/usuario/${uid}/favoritos-destacados`),
      fetch(`/api/usuario/${uid}/estadisticas`),
      fetch(`/api/pendientes/${uid}`),
      fetch(`/api/listas/usuario/${uid}`),
    ]);
    if (rRes.ok) setResenas(await rRes.json());
    if (fRes.ok) {
      const data: JuegoFav[] = await fRes.json();
      setFavoritosDestacados(Array.from({ length: 4 }, (_, i) => data[i] ?? null));
    }
    if (sRes.ok) setEstadisticas(await sRes.json());
    if (pRes.ok) setPendientes(await pRes.json());
    if (lRes.ok) setListas(await lRes.json());
  };

  const guardarCambiosPerfil = async () => {
    if (!editUsername.trim()) { aviso("El nombre no puede estar vacío", "error"); return; }
    setGuardandoPerfil(true);
    try {
      const res = await fetch(`/api/usuario/${usuario.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: editUsername.trim(), foto_perfil: previewFoto }),
      });
      const data = await res.json();
      if (!res.ok) { aviso(data.error || "Error al actualizar perfil", "error"); return; }
      const usuarioActualizado = data.usuario || { ...usuario, username: editUsername.trim(), foto_perfil: previewFoto };
      setUsuario(usuarioActualizado); localStorage.setItem("user", JSON.stringify(usuarioActualizado)); setModoEdicion(false);
      aviso("Perfil actualizado", "success");
    } catch { aviso("Error de conexión al actualizar perfil", "error"); } finally { setGuardandoPerfil(false); }
  };

  // Escala la foto a máximo 300×300px y la convierte a JPEG base64 para guardarla en la BD
  const alCambiarFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { aviso("Máximo 5 MB", "error"); return; }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const MAX = 300;
      const ratio = Math.min(MAX / img.width, MAX / img.height, 1);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      setPreviewFoto(canvas.toDataURL("image/jpeg", 0.75));
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
  };

  const abrirSelector = () => {
    setSeleccionTemp(favoritosDestacados.filter(Boolean) as JuegoFav[]);
    setPestanaSelector("resenas"); setQueryBusqueda(""); setResultadosBusqueda([]); setSelectorAbierto(true);
  };

  const alternarSeleccion = (j: JuegoFav) => setSeleccionTemp((prev) => {
    const idx = prev.findIndex((x) => x.igdb_id === j.igdb_id);
    if (idx !== -1) return prev.filter((_, i) => i !== idx);
    if (prev.length >= 4) return prev;
    return [...prev, j];
  });

  const buscarJuegosGlobal = async () => {
    if (!queryBusqueda.trim()) return;
    setCargandoBusqueda(true);
    try {
      const res = await fetch(`/api/buscar/${encodeURIComponent(queryBusqueda.trim())}`);
      if (res.ok) setResultadosBusqueda(await res.json());
    } finally { setCargandoBusqueda(false); }
  };

  const guardarFavoritos = async () => {
    setGuardandoFavoritos(true);
    try {
      const res = await fetch(`/api/usuario/${usuario.id}/favoritos-destacados`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favoritos: seleccionTemp }),
      });
      if (!res.ok) throw new Error();
      setFavoritosDestacados(Array.from({ length: 4 }, (_, i) => seleccionTemp[i] ?? null));
      setSelectorAbierto(false);
    } catch { aviso("Error al guardar favoritos", "error"); } finally { setGuardandoFavoritos(false); }
  };

  const abrirEditarResena = (r: any) => {
    setResenaEditando(r); setEditPuntuacion(r.puntuacion); setEditTexto(r.resena || "");
    try { setEditFecha(new Date(r.fecha_creada).toISOString().split("T")[0]); } catch { setEditFecha(""); }
    setEdicionResenaAbierta(true);
  };

  const guardarEdicionResena = async () => {
    if (editPuntuacion === 0) { aviso("Selecciona puntuación", "error"); return; }
    if (editTexto.trim().length > 0 && editTexto.trim().length < 30) { aviso("Mínimo 30 caracteres o deja vacío", "error"); return; }
    setGuardandoResena(true);
    try {
      const res = await fetch(`/api/resenas/${usuario.id}/${resenaEditando.juego_id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ puntuacion: editPuntuacion, resena: editTexto.trim(), fecha: editFecha }),
      });
      if (!res.ok) throw new Error();
      setResenas((prev) => prev.map((r) =>
        r.juego_id === resenaEditando.juego_id
          ? { ...r, puntuacion: editPuntuacion, resena: editTexto.trim(), fecha_creada: editFecha } : r
      ));
      setEdicionResenaAbierta(false);
      aviso("Reseña actualizada", "success");
    } catch { aviso("Error al guardar", "error"); } finally { setGuardandoResena(false); }
  };

  const eliminarResena = async (r: any) => {
    if (!await avisoConfirm(`¿Eliminar la valoración de "${r.titulo}"?`)) return;
    try {
      const res = await fetch(`/api/resenas/${usuario.id}/${r.juego_id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setResenas((prev) => prev.filter((x) => x.juego_id !== r.juego_id));
    } catch { aviso("Error al eliminar", "error"); }
  };

  const abrirCrearLista = () => { setEditandoLista(null); setListaNombre(""); setListaDesc(""); setModalListaAbierto(true); };
  const abrirEditarLista = (lista: any) => { setEditandoLista(lista); setListaNombre(lista.nombre); setListaDesc(lista.descripcion || ""); setModalListaAbierto(true); };

  const guardarLista = async () => {
    if (!listaNombre.trim()) { aviso("El nombre es obligatorio", "error"); return; }
    setGuardandoLista(true);
    try {
      if (editandoLista) {
        await fetch(`/api/listas/${editandoLista.id}`, {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre: listaNombre.trim(), descripcion: listaDesc.trim() }),
        });
        setListas((prev) => prev.map((l) => l.id === editandoLista.id ? { ...l, nombre: listaNombre.trim(), descripcion: listaDesc.trim() } : l));
        if (listaActiva?.id === editandoLista.id) setListaActiva((p: any) => ({ ...p, nombre: listaNombre.trim(), descripcion: listaDesc.trim() }));
      } else {
        const res = await fetch("/api/listas", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ usuario_id: usuario.id, nombre: listaNombre.trim(), descripcion: listaDesc.trim() }),
        });
        const data = await res.json();
        setListas((prev) => [{ id: data.id, nombre: listaNombre.trim(), descripcion: listaDesc.trim(), juegos_count: 0 }, ...prev]);
      }
      setModalListaAbierto(false);
    } catch { aviso("Error al guardar lista", "error"); } finally { setGuardandoLista(false); }
  };

  const eliminarLista = async (listaId: number) => {
    if (!await avisoConfirm("¿Eliminar esta lista?")) return;
    try {
      await fetch(`/api/listas/${listaId}`, { method: "DELETE" });
      setListas((prev) => prev.filter((l) => l.id !== listaId));
      if (listaActiva?.id === listaId) setListaActiva(null);
    } catch { aviso("Error al eliminar lista", "error"); }
  };

  const abrirLista = async (lista: any) => {
    setListaActiva(lista); setAñadirJuegoAbierto(false); setQueryAñadir(""); setResultadosAñadir([]);
    try {
      const res = await fetch(`/api/listas/${lista.id}/juegos`);
      if (res.ok) setListaJuegos(await res.json());
    } catch { setListaJuegos([]); }
  };

  const eliminarDeLista = async (igdbId: string) => {
    try {
      await fetch(`/api/listas/${listaActiva.id}/juegos/${igdbId}`, { method: "DELETE" });
      setListaJuegos((prev) => prev.filter((j) => String(j.igdb_id) !== igdbId));
      setListas((prev) => prev.map((l) => l.id === listaActiva.id ? { ...l, juegos_count: l.juegos_count - 1 } : l));
    } catch { aviso("Error al eliminar juego de la lista", "error"); }
  };

  const buscarParaLista = async () => {
    if (!queryAñadir.trim()) return;
    setCargandoAñadir(true);
    try {
      const res = await fetch(`/api/buscar/${encodeURIComponent(queryAñadir.trim())}`);
      if (res.ok) setResultadosAñadir(await res.json());
    } finally { setCargandoAñadir(false); }
  };

  const añadirALista = async (juego: any) => {
    const igdbId = String(juego.igdb_id ?? juego.id);
    const titulo = juego.titulo ?? juego.name ?? "";
    const coverUrl = normalizarPortada(juego.cover_url || juego.cover?.url || "");
    const jf = { igdb_id: igdbId, titulo, cover_url: coverUrl };
    const yaEsta = listaJuegos.some((j) => String(j.igdb_id) === jf.igdb_id);
    if (yaEsta) return;
    try {
      await fetch(`/api/listas/${listaActiva.id}/juegos`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(jf),
      });
      setListaJuegos((prev) => [...prev, jf]);
      setListas((prev) => prev.map((l) => l.id === listaActiva.id ? { ...l, juegos_count: l.juegos_count + 1 } : l));
    } catch { aviso("Error al añadir juego", "error"); }
  };

  // Al pulsar una barra del histograma, filtra el diario por esa puntuación y activa la pestaña
  const pulsarHistograma = (star: number) => {
    setFiltroEstrellas(filtroEstrellas === star ? null : star);
    setPestanaActiva("diario");
  };

  const obtenerIniciales = (name: string) => name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  const colorAvatar = (name: string) => ["#22c55e", "#3b82f6", "#8b5cf6", "#f59e0b", "#ec4899"][name.charCodeAt(0) % 5];

  // Los 10 valores posibles de puntuación (medias estrellas de 0.5 a 5)
  const MEDIAS_ESTRELLAS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  // Convierte un número de puntuación en texto de estrellas: 2.5 → "★★½"
  const etiquetaEstrella = (n: number) => "★".repeat(Math.floor(n)) + (n % 1 ? "½" : "");

  // El histograma se computa inline porque depende de resenas (estado) y no merece un useMemo propio
  const datosHistograma = MEDIAS_ESTRELLAS.map((star) => ({
    star, count: resenas.filter((r) => Number(r.puntuacion) === star).length,
  }));
  const maxConteo = Math.max(...datosHistograma.map((h) => h.count), 1);

  const resenasConTexto = resenas.filter((r) => r.resena && r.resena.trim().length > 0);
  const resenasFiltradas = filtroEstrellas !== null
    ? resenas.filter((r) => Number(r.puntuacion) === filtroEstrellas)
    : resenasConTexto;

  const actividadReciente = resenas.slice(0, 4);
  // sugeridos: juegos ya valorados por el usuario, usados como opciones en selectores de favoritos y listas
  const sugeridos: JuegoFav[] = resenas.map((r) => ({ igdb_id: String(r.igdb_id), titulo: r.titulo, cover_url: normalizarPortada(r.cover_url) }));

  const TAB_LABELS: Record<Pestana, string> = { perfil: "Perfil", diario: "Reseñas", listas: "Listas", pendientes: "Pendientes" };

  if (cargando) return <div className="profile-page"><Navbar /><div className="profile-loading">Cargando...</div></div>;
  if (!usuario) return <div className="profile-page"><Navbar /><div className="profile-loading">Debes iniciar sesión.</div></div>;

  return (
    <div className="profile-page">
      <Navbar />

      <div className="profile-header-section">
        <div className="profile-avatar" style={{ backgroundColor: previewFoto ? "transparent" : colorAvatar(usuario.username) }}>
          {previewFoto ? <img src={previewFoto} alt={usuario.username} /> : <span className="avatar-initials">{obtenerIniciales(usuario.username)}</span>}
        </div>
        <h1 className="profile-username">{usuario.username}</h1>
        <div className="profile-stats-row">
          <div className="profile-stat"><span className="stat-number">{estadisticas?.seguidores ?? 0}</span><span className="stat-label">Seguidores</span></div>
          <div className="stat-divider" />
          <div className="profile-stat"><span className="stat-number">{resenasConTexto.length}</span><span className="stat-label">Reseñas</span></div>
          <div className="stat-divider" />
          <div className="profile-stat"><span className="stat-number">{estadisticas?.promedio ? Number(estadisticas.promedio).toFixed(1) : "—"}</span><span className="stat-label">Promedio</span></div>
        </div>
        <button className="edit-profile-btn" onClick={() => setModoEdicion(true)}>Editar Perfil</button>
      </div>

      <div className="profile-tabs">
        {(Object.keys(TAB_LABELS) as Pestana[]).map((tab) => (
          <button key={tab} className={`profile-tab ${pestanaActiva === tab ? "active" : ""}`} onClick={() => setPestanaActiva(tab)}>
            {TAB_LABELS[tab]}
            {tab === "diario" && filtroEstrellas !== null && <span className="tab-filter-dot" />}
            {tab === "pendientes" && pendientes.length > 0 && <span className="tab-count">{pendientes.length}</span>}
          </button>
        ))}
      </div>

      <div className="profile-content">

        {pestanaActiva === "perfil" && (
          <>
            <section className="lb-section">
              <div className="lb-section-header">
                <h2 className="lb-section-title">Favoritos</h2>
                <button className="edit-favs-btn" onClick={abrirSelector}>Editar</button>
              </div>
              <div className="favorites-row">
                {favoritosDestacados.map((j, i) =>
                  j ? (
                    <div key={j.igdb_id} className="fav-card" title={j.titulo} onClick={abrirSelector}>
                      <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                    </div>
                  ) : (
                    <div key={i} className="fav-card fav-card--empty" onClick={abrirSelector}><span>+</span></div>
                  )
                )}
              </div>
            </section>

            {actividadReciente.length > 0 && (
              <section className="lb-section">
                <h2 className="lb-section-title">Actividad Reciente</h2>
                <div className="activity-row">
                  {actividadReciente.map((r) => (
                    <div key={r.id} className="activity-card" onClick={() => abrirEditarResena(r)}>
                      <div className="activity-cover">
                        <img src={normalizarPortada(r.cover_url) || "https://via.placeholder.com/100x150"} alt={r.titulo} />
                        <div className="activity-edit-overlay">✏</div>
                      </div>
                      <div className="activity-meta">
                        <MostrarEstrellas rating={r.puntuacion} />
                        {r.resena && r.resena.trim().length > 0 && <span className="activity-review-icon">≡</span>}
                      </div>
                    </div>
                  ))}
                </div>
                {resenasConTexto.length > 0 && (
                  <button className="more-activity-btn" onClick={() => setPestanaActiva("diario")}>Más actividad <span>›</span></button>
                )}
              </section>
            )}

            {resenas.length > 0 && (
              <section className="lb-section histogram-section">
                <div className="histogram">
                  {datosHistograma.map(({ star, count }) => (
                    <div
                      key={star}
                      className={`histogram-bar-wrap ${filtroEstrellas === star ? "active-filter" : ""}`}
                      onMouseEnter={() => setBarraHovered(star)}
                      onMouseLeave={() => setBarraHovered(null)}
                      onClick={() => pulsarHistograma(star)}
                    >
                      {barraHovered === star && (
                        <div className="histogram-tooltip">{count} {count === 1 ? "val." : "vals."}</div>
                      )}
                      <div className="histogram-bar" style={{ height: `${Math.max((count / maxConteo) * 60, count > 0 ? 4 : 0)}px` }} />
                    </div>
                  ))}
                </div>
                <div className="histogram-labels">
                  {datosHistograma.map(({ star }) => (
                    <span key={star} className="hist-num">{star % 1 ? star : star.toFixed(0)}</span>
                  ))}
                </div>
                {filtroEstrellas !== null && (
                  <p className="histogram-hint">
                    Filtrando {etiquetaEstrella(filtroEstrellas)} en Reseñas
                    <button className="clear-filter-inline" onClick={() => setFiltroEstrellas(null)}>Quitar filtro</button>
                  </p>
                )}
              </section>
            )}
          </>
        )}

        {pestanaActiva === "diario" && (
          <section className="lb-section">
            <div className="lb-section-header">
              <h2 className="lb-section-title">Mis Reseñas</h2>
              {filtroEstrellas !== null && (
                <div className="diary-filter-badge">
                  {etiquetaEstrella(filtroEstrellas)}
                  <button onClick={() => setFiltroEstrellas(null)}>✕</button>
                </div>
              )}
            </div>
            {resenasFiltradas.length === 0 ? (
              <p className="empty-msg">{filtroEstrellas !== null ? `No hay reseñas con ${etiquetaEstrella(filtroEstrellas)}.` : "Aún no has escrito reseñas."}</p>
            ) : (
              <div className="resenas-list">
                {resenasFiltradas.map((r) => (
                  <div key={r.id} className="resena-card">
                    <img src={normalizarPortada(r.cover_url) || "https://via.placeholder.com/100x150"} alt={r.titulo} className="resena-cover" />
                    <div className="resena-body">
                      <h3 className="resena-titulo">{r.titulo}</h3>
                      <div className="resena-rating">
                        <MostrarEstrellas rating={r.puntuacion} />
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

        {pestanaActiva === "listas" && (
          <section className="lb-section">
            {listaActiva ? (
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

                {añadirJuegoAbierto ? (
                  <div className="add-juego-panel">
                    <div className="picker-search-row">
                      <input
                        className="picker-search-input" type="text" placeholder="Buscar juego..." value={queryAñadir}
                        onChange={(e) => { setQueryAñadir(e.target.value); if (!e.target.value.trim()) setResultadosAñadir([]); }}
                        onKeyDown={(e) => e.key === "Enter" && buscarParaLista()} autoFocus
                      />
                      <button className="picker-search-btn" onClick={buscarParaLista} disabled={cargandoAñadir}>{cargandoAñadir ? "..." : "Buscar"}</button>
                      <button className="picker-search-btn picker-search-btn--ghost" onClick={() => { setAñadirJuegoAbierto(false); setResultadosAñadir([]); setQueryAñadir(""); }}>✕</button>
                    </div>
                    {resultadosAñadir.length > 0 ? (
                      <>
                        <p className="add-juego-label">Resultados</p>
                        <div className="picker-grid add-juego-grid">
                          {resultadosAñadir.map((j) => {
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
                                <div key={j.igdb_id} className={`picker-game ${yaEsta ? "selected" : ""}`} onClick={() => !yaEsta && añadirALista(j)} title={j.titulo}>
                                  <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                                  {yaEsta && <div className="picker-badge">✓</div>}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                    <button className="add-juego-confirmar" onClick={() => { setAñadirJuegoAbierto(false); setResultadosAñadir([]); setQueryAñadir(""); }}>Confirmar</button>
                  </div>
                ) : (
                  <button className="edit-favs-btn" style={{ marginBottom: "1rem" }} onClick={() => setAñadirJuegoAbierto(true)}>+ Añadir juego</button>
                )}

                {listaJuegos.length === 0 ? (
                  <p className="empty-msg">Lista vacía. Añade juegos con el buscador.</p>
                ) : (
                  <div className="picker-grid">
                    {listaJuegos.map((j) => (
                      <div key={j.igdb_id} className="picker-game lista-game" title={j.titulo}>
                        <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                        <button className="slot-remove" onClick={() => eliminarDeLista(String(j.igdb_id))}>✕</button>
                      </div>
                    ))}
                  </div>
                )}
                <button className="aceptar-btn" onClick={() => setListaActiva(null)}>Aceptar</button>
              </>
            ) : (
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

        {pestanaActiva === "pendientes" && (
          <section className="lb-section">
            <h2 className="lb-section-title">Pendientes</h2>
            {pendientes.length === 0 ? (
              <p className="empty-msg">No tienes juegos pendientes. Añádelos desde Descubrir.</p>
            ) : (
              <div className="picker-grid">
                {pendientes.map((p) => (
                  <PendienteCard
                    key={p.igdb_id}
                    pendiente={{ igdb_id: String(p.igdb_id), titulo: p.titulo, cover_url: p.cover_url || "" }}
                    userId={usuario.id}
                    onEliminar={(igdb_id) => setPendientes((prev) => prev.filter((x) => String(x.igdb_id) !== igdb_id))}
                    onReviewGuardada={() => cargarDatos(usuario.id)}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {selectorAbierto && (
        <div className="modal-overlay" onClick={() => setSelectorAbierto(false)}>
          <div className="picker-modal" onClick={(e) => e.stopPropagation()}>
            <div className="picker-header">
              <h2>Elegir Favoritos</h2>
              <button className="close-btn" onClick={() => setSelectorAbierto(false)}>✕</button>
            </div>
            <div className="picker-slots">
              {[0, 1, 2, 3].map((i) => {
                const j = seleccionTemp[i];
                return (
                  <div key={i} className={`picker-slot ${j ? "filled" : ""}`}>
                    {j ? (<><img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} /><button className="slot-remove" onClick={() => alternarSeleccion(j)}>✕</button></>) : <span className="slot-empty-num">{i + 1}</span>}
                  </div>
                );
              })}
            </div>
            <p className="picker-count">{seleccionTemp.length}/4 seleccionados</p>
            <div className="picker-tabs-nav">
              <button className={`picker-tab-btn ${pestanaSelector === "resenas" ? "active" : ""}`} onClick={() => setPestanaSelector("resenas")}>Mis valoraciones</button>
              <button className={`picker-tab-btn ${pestanaSelector === "buscar" ? "active" : ""}`} onClick={() => setPestanaSelector("buscar")}>Buscar juego</button>
            </div>
            <div className="picker-body">
              {pestanaSelector === "resenas" && (
                sugeridos.length === 0 ? <p className="picker-empty">Aún no tienes valoraciones.</p> : (
                  <div className="picker-grid">
                    {sugeridos.map((j) => {
                      const seleccionado = seleccionTemp.some((x) => x.igdb_id === j.igdb_id);
                      const indice = seleccionTemp.findIndex((x) => x.igdb_id === j.igdb_id);
                      const bloqueado = !seleccionado && seleccionTemp.length >= 4;
                      return (
                        <div key={j.igdb_id} className={`picker-game ${seleccionado ? "selected" : ""} ${bloqueado ? "disabled" : ""}`} onClick={() => !bloqueado && alternarSeleccion(j)} title={j.titulo}>
                          <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                          {seleccionado && <div className="picker-badge">{indice + 1}</div>}
                        </div>
                      );
                    })}
                  </div>
                )
              )}
              {pestanaSelector === "buscar" && (
                <div className="picker-search-wrap">
                  <div className="picker-search-row">
                    <input className="picker-search-input" type="text" placeholder="Nombre del juego..." value={queryBusqueda} onChange={(e) => setQueryBusqueda(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscarJuegosGlobal()} autoFocus />
                    <button className="picker-search-btn" onClick={buscarJuegosGlobal} disabled={cargandoBusqueda}>{cargandoBusqueda ? "..." : "Buscar"}</button>
                  </div>
                  {resultadosBusqueda.length > 0 && (
                    <div className="picker-grid">
                      {resultadosBusqueda.map((j) => {
                        const jf: JuegoFav = { igdb_id: String(j.id), titulo: j.name, cover_url: normalizarPortada(j.cover?.url) };
                        const seleccionado = seleccionTemp.some((x) => x.igdb_id === jf.igdb_id);
                        const indice = seleccionTemp.findIndex((x) => x.igdb_id === jf.igdb_id);
                        const bloqueado = !seleccionado && seleccionTemp.length >= 4;
                        return (
                          <div key={jf.igdb_id} className={`picker-game ${seleccionado ? "selected" : ""} ${bloqueado ? "disabled" : ""}`} onClick={() => !bloqueado && alternarSeleccion(jf)} title={jf.titulo}>
                            <img src={jf.cover_url || "https://via.placeholder.com/200x300"} alt={jf.titulo} />
                            {seleccionado && <div className="picker-badge">{indice + 1}</div>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {resultadosBusqueda.length === 0 && !cargandoBusqueda && <p className="picker-empty">Escribe y pulsa Buscar.</p>}
                </div>
              )}
            </div>
            <button className="picker-save-btn" onClick={guardarFavoritos} disabled={guardandoFavoritos}>{guardandoFavoritos ? "Guardando..." : "Guardar Favoritos"}</button>
          </div>
        </div>
      )}

      {edicionResenaAbierta && resenaEditando && (
        <div className="modal-overlay" onClick={() => setEdicionResenaAbierta(false)}>
          <div className="modal-edit-perfil" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setEdicionResenaAbierta(false)}>✕</button>
            <h2>Editar Valoración</h2>
            <p className="edit-review-game">{resenaEditando.titulo}</p>
            <div className="edit-form">
              <div className="form-group">
                <label>Puntuación {editPuntuacion > 0 && <span className="rating-label-val">{editPuntuacion}★</span>}</label>
                <EstrellasInteractivas value={editPuntuacion} onChange={setEditPuntuacion} />
              </div>
              <div className="form-group">
                <label>Reseña <span className="optional">(opcional — mín. 30 caracteres si escribes)</span></label>
                <textarea className="form-textarea" value={editTexto} onChange={(e) => setEditTexto(e.target.value)} placeholder="Deja vacío para solo puntuar..." rows={4} />
                {editTexto.trim().length > 0 && editTexto.trim().length < 30 && <p className="field-hint">Mínimo 30 caracteres o deja vacío</p>}
              </div>
              <div className="form-group">
                <label>Fecha</label>
                <input type="date" className="form-date" value={editFecha} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setEditFecha(e.target.value)} />
              </div>
              <div className="edit-actions">
                <button className="save-btn" onClick={guardarEdicionResena} disabled={guardandoResena || (editTexto.trim().length > 0 && editTexto.trim().length < 30)}>
                  {guardandoResena ? "Guardando..." : "Guardar"}
                </button>
                <button className="delete-review-btn" onClick={() => { setEdicionResenaAbierta(false); eliminarResena(resenaEditando); }}>Eliminar valoración</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modalListaAbierto && (
        <div className="modal-overlay" onClick={() => setModalListaAbierto(false)}>
          <div className="modal-edit-perfil" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setModalListaAbierto(false)}>✕</button>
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

      {modoEdicion && (
        <div className="modal-overlay" onClick={() => setModoEdicion(false)}>
          <div className="modal-edit-perfil" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setModoEdicion(false)}>✕</button>
            <h2>Editar Perfil</h2>
            <div className="edit-form">
              <div className="form-group">
                <label>Nombre de Usuario</label>
                <input type="text" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} placeholder="Tu nombre de usuario" />
              </div>
              <div className="form-group">
                <label>Foto de Perfil</label>
                <div className="foto-upload">
                  {previewFoto && <img src={previewFoto} alt="Preview" className="foto-preview" />}
                  <input type="file" accept="image/*" onChange={alCambiarFoto} className="file-input" />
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
