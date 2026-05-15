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

// ── Visualización de estrellas ────────────────────────────────────────────────
// Muestra una puntuación de 0–5 como estrellas con soporte de medias estrellas
function MostrarEstrellas({ rating }: { rating: number }) {
  return (
    <div className="mostrar-estrellas">
      {[1, 2, 3, 4, 5].map((s) => {
        const full = rating >= s;
        const half = !full && rating >= s - 0.5;
        return (
          <span key={s} className="wrap-estrella">
            <span className="fondo-estrella">★</span>
            <span className="relleno-estrella" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

// ── Selector interactivo de estrellas ─────────────────────────────────────────
// El valor se determina por la mitad en la que se hace click dentro de cada estrella
function EstrellasInteractivas({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [resaltado, setResaltado] = useState<number | null>(null);
  const muestra = resaltado ?? value;
  const calcularValor = (e: React.MouseEvent<HTMLSpanElement>, s: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientX - rect.left < rect.width / 2 ? s - 0.5 : s;
  };
  return (
    <div className="selector-estrellas" onMouseLeave={() => setResaltado(null)}>
      {[1, 2, 3, 4, 5].map((s) => {
        const full = muestra >= s; const half = !full && muestra >= s - 0.5;
        return (
          <span key={s} className="wrap-estrella-grande" onMouseMove={(e) => setResaltado(calcularValor(e, s))} onClick={(e) => onChange(calcularValor(e, s))}>
            <span className="fondo-estrella">★</span>
            <span className="relleno-estrella" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function PaginaPerfil() {
  const [usuario, setUsuario] = useState<any>(null);
  const [cargando, setCargando] = useState(true);
  const [pestanaActiva, setPestanaActiva] = useState<Pestana>("perfil");

  const [resenas, setResenas] = useState<any[]>([]);
  const [favoritosDestacados, setFavoritosDestacados] = useState<(JuegoFav | null)[]>([null, null, null, null]);
  const [estadisticas, setEstadisticas] = useState<any>(null);
  const [pendientes, setPendientes] = useState<any[]>([]);
  const [listas, setListas] = useState<any[]>([]);

  // ── Estado del modal de edición de perfil ──
  const [modoEdicion, setModoEdicion] = useState(false);
  const [editUsername, setEditUsername] = useState("");
  const [previewFoto, setPreviewFoto] = useState("");
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);

  // ── Estado del selector de favoritos destacados ──
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const [pestanaSelector, setPestanaSelector] = useState<PestanaSelectorFav>("resenas");
  const [seleccionTemp, setSeleccionTemp] = useState<JuegoFav[]>([]);
  const [queryBusqueda, setQueryBusqueda] = useState("");
  const [resultadosBusqueda, setResultadosBusqueda] = useState<any[]>([]);
  const [cargandoBusqueda, setCargandoBusqueda] = useState(false);
  const [guardandoFavoritos, setGuardandoFavoritos] = useState(false);

  // ── Estado del histograma de puntuaciones ──
  const [barraHovered, setBarraHovered] = useState<number | null>(null);
  const [filtroEstrellas, setFiltroEstrellas] = useState<number | null>(null);

  // ── Estado del modal de edición de reseña ──
  const [edicionResenaAbierta, setEdicionResenaAbierta] = useState(false);
  const [resenaEditando, setResenaEditando] = useState<any>(null);
  const [editPuntuacion, setEditPuntuacion] = useState(0);
  const [editTexto, setEditTexto] = useState("");
  const [editFecha, setEditFecha] = useState("");
  const [guardandoResena, setGuardandoResena] = useState(false);

  // ── Estado del módulo de listas ──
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
  // sugeridos: juegos ya valorados por el usuario, deduplicados por igdb_id para evitar keys duplicadas en React
  const sugeridos: JuegoFav[] = [...new Map(
    resenas.map((r) => [String(r.igdb_id), { igdb_id: String(r.igdb_id), titulo: r.titulo, cover_url: normalizarPortada(r.cover_url) }])
  ).values()];

  const TAB_LABELS: Record<Pestana, string> = { perfil: "Perfil", diario: "Reseñas", listas: "Listas", pendientes: "Pendientes" };

  // ── Estados de carga / sin sesión ────────────────────────────────────────────
  if (cargando) return <div className="pagina-perfil"><Navbar /><div className="cargando-perfil">Cargando...</div></div>;
  if (!usuario) return <div className="pagina-perfil"><Navbar /><div className="cargando-perfil">Debes iniciar sesión.</div></div>;

  return (
    <div className="pagina-perfil">
      <Navbar />

      {/* ── Cabecera: avatar, nombre y estadísticas ── */}
      <div className="cabecera-perfil">
        <div className="avatar-perfil" style={{ backgroundColor: previewFoto ? "transparent" : colorAvatar(usuario.username) }}>
          {previewFoto ? <img src={previewFoto} alt={usuario.username} /> : <span className="iniciales-avatar">{obtenerIniciales(usuario.username)}</span>}
        </div>
        <h1 className="nombre-usuario">{usuario.username}</h1>
        <div className="fila-estadisticas">
          <div className="estadistica"><span className="numero-estadistica">{estadisticas?.seguidores ?? 0}</span><span className="etiqueta-estadistica">Seguidores</span></div>
          <div className="divisor-estadisticas" />
          <div className="estadistica"><span className="numero-estadistica">{resenasConTexto.length}</span><span className="etiqueta-estadistica">Reseñas</span></div>
          <div className="divisor-estadisticas" />
          <div className="estadistica"><span className="numero-estadistica">{estadisticas?.promedio ? Number(estadisticas.promedio).toFixed(1) : "—"}</span><span className="etiqueta-estadistica">Promedio</span></div>
        </div>
        <button className="btn-editar-perfil" onClick={() => setModoEdicion(true)}>Editar Perfil</button>
      </div>

      {/* ── Barra de pestañas de navegación ── */}
      <div className="barra-pestanas">
        {(Object.keys(TAB_LABELS) as Pestana[]).map((tab) => (
          <button key={tab} className={`pestana ${pestanaActiva === tab ? "activa" : ""}`} onClick={() => setPestanaActiva(tab)}>
            {TAB_LABELS[tab]}
            {tab === "diario" && filtroEstrellas !== null && <span className="punto-filtro" />}
            {tab === "pendientes" && pendientes.length > 0 && <span className="contador-pendientes">{pendientes.length}</span>}
          </button>
        ))}
      </div>

      {/* ── Contenido principal según pestaña activa ── */}
      <div className="contenido-perfil">

        {/* ── Pestaña PERFIL: favoritos, actividad reciente e histograma ── */}
        {pestanaActiva === "perfil" && (
          <>
            {/* Favoritos destacados */}
            <section className="seccion">
              <div className="cabecera-seccion">
                <h2 className="titulo-seccion">Favoritos</h2>
                <button className="btn-editar" onClick={abrirSelector}>Editar</button>
              </div>
              <div className="fila-favoritos">
                {favoritosDestacados.map((j, i) =>
                  j ? (
                    <div key={j.igdb_id} className="tarjeta-favorito" title={j.titulo} onClick={abrirSelector}>
                      <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                    </div>
                  ) : (
                    <div key={i} className="tarjeta-favorito tarjeta-favorito--vacia" onClick={abrirSelector}><span>+</span></div>
                  )
                )}
              </div>
            </section>

            {/* Actividad reciente: últimas 4 valoraciones */}
            {actividadReciente.length > 0 && (
              <section className="seccion">
                <h2 className="titulo-seccion">Actividad Reciente</h2>
                <div className="fila-actividad">
                  {actividadReciente.map((r) => (
                    <div key={r.id} className="tarjeta-actividad" onClick={() => abrirEditarResena(r)}>
                      <div className="portada-actividad">
                        <img src={normalizarPortada(r.cover_url) || "https://via.placeholder.com/100x150"} alt={r.titulo} />
                        <div className="overlay-edicion">✏</div>
                      </div>
                      <div className="meta-actividad">
                        <MostrarEstrellas rating={r.puntuacion} />
                        {r.resena && r.resena.trim().length > 0 && <span className="icono-tiene-resena">≡</span>}
                      </div>
                    </div>
                  ))}
                </div>
                {resenasConTexto.length > 0 && (
                  <button className="btn-mas-actividad" onClick={() => setPestanaActiva("diario")}>Más actividad <span>›</span></button>
                )}
              </section>
            )}

            {/* Histograma de distribución de puntuaciones */}
            {resenas.length > 0 && (
              <section className="seccion seccion-histograma">
                <div className="histograma">
                  {datosHistograma.map(({ star, count }) => (
                    <div
                      key={star}
                      className={`columna-histograma ${filtroEstrellas === star ? "filtro-activo" : ""}`}
                      onMouseEnter={() => setBarraHovered(star)}
                      onMouseLeave={() => setBarraHovered(null)}
                      onClick={() => pulsarHistograma(star)}
                    >
                      {barraHovered === star && (
                        <div className="tooltip-histograma">{count} {count === 1 ? "val." : "vals."}</div>
                      )}
                      <div className="barra-histograma" style={{ height: `${Math.max((count / maxConteo) * 60, count > 0 ? 4 : 0)}px` }} />
                    </div>
                  ))}
                </div>
                <div className="etiquetas-histograma">
                  {datosHistograma.map(({ star }) => (
                    <span key={star} className="num-estrella">{star % 1 ? star : star.toFixed(0)}</span>
                  ))}
                </div>
                {filtroEstrellas !== null && (
                  <p className="pista-histograma">
                    Filtrando {etiquetaEstrella(filtroEstrellas)} en Reseñas
                    <button className="btn-limpiar-filtro" onClick={() => setFiltroEstrellas(null)}>Quitar filtro</button>
                  </p>
                )}
              </section>
            )}
          </>
        )}

        {/* ── Pestaña DIARIO: lista de reseñas escritas ── */}
        {pestanaActiva === "diario" && (
          <section className="seccion">
            <div className="cabecera-seccion">
              <h2 className="titulo-seccion">Mis Reseñas</h2>
              {filtroEstrellas !== null && (
                <div className="badge-filtro-diario">
                  {etiquetaEstrella(filtroEstrellas)}
                  <button onClick={() => setFiltroEstrellas(null)}>✕</button>
                </div>
              )}
            </div>
            {resenasFiltradas.length === 0 ? (
              <p className="mensaje-vacio">{filtroEstrellas !== null ? `No hay reseñas con ${etiquetaEstrella(filtroEstrellas)}.` : "Aún no has escrito reseñas."}</p>
            ) : (
              <div className="lista-resenas">
                {resenasFiltradas.map((r) => (
                  <div key={r.id} className="tarjeta-resena">
                    <img src={normalizarPortada(r.cover_url) || "https://via.placeholder.com/100x150"} alt={r.titulo} className="portada-resena" />
                    <div className="cuerpo-resena">
                      <h3 className="resena-titulo">{r.titulo}</h3>
                      <div className="valoracion-resena">
                        <MostrarEstrellas rating={r.puntuacion} />
                        <span className="numero-puntuacion">{r.puntuacion}★</span>
                        <span className="icono-tiene-resena">≡</span>
                      </div>
                      <p className="resena-texto">{r.resena}</p>
                      <div className="pie-resena">
                        <span className="resena-fecha">{new Date(r.fecha_creada).toLocaleDateString("es-ES")}</span>
                        <div className="acciones-resena">
                          <button className="btn-accion-resena" onClick={() => abrirEditarResena(r)}>✏ Editar</button>
                          <button className="btn-accion-resena peligro" onClick={() => eliminarResena(r)}>✕ Eliminar</button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ── Pestaña LISTAS: gestión de listas de juegos ── */}
        {pestanaActiva === "listas" && (
          <section className="seccion">
            {listaActiva ? (
              <>
                {/* Vista detalle de una lista */}
                <div className="cabecera-seccion">
                  <h2 className="titulo-seccion" style={{ marginBottom: 0 }}>Mis Listas</h2>
                  <div className="acciones-lista-detalle">
                    <button className="btn-editar" onClick={() => abrirEditarLista(listaActiva)}>✏ Editar</button>
                    <button className="btn-editar btn-peligroso" onClick={() => eliminarLista(listaActiva.id)}>✕</button>
                  </div>
                </div>
                <h2 className="titulo-lista-detalle">{listaActiva.nombre}</h2>
                {listaActiva.descripcion && <p className="lista-desc">{listaActiva.descripcion}</p>}

                {/* Panel de búsqueda para añadir juegos a la lista */}
                {añadirJuegoAbierto ? (
                  <div className="panel-añadir">
                    <div className="fila-busqueda">
                      <input
                        className="input-busqueda" type="text" placeholder="Buscar juego..." value={queryAñadir}
                        onChange={(e) => { setQueryAñadir(e.target.value); if (!e.target.value.trim()) setResultadosAñadir([]); }}
                        onKeyDown={(e) => e.key === "Enter" && buscarParaLista()} autoFocus
                      />
                      <button className="btn-busqueda" onClick={buscarParaLista} disabled={cargandoAñadir}>{cargandoAñadir ? "..." : "Buscar"}</button>
                      <button className="btn-busqueda btn-busqueda--secundario" onClick={() => { setAñadirJuegoAbierto(false); setResultadosAñadir([]); setQueryAñadir(""); }}>✕</button>
                    </div>
                    {resultadosAñadir.length > 0 ? (
                      <>
                        <p className="etiqueta-añadir">Resultados</p>
                        <div className="cuadricula-juegos cuadricula-añadir">
                          {resultadosAñadir.map((j) => {
                            const yaEsta = listaJuegos.some((x) => String(x.igdb_id) === String(j.id));
                            return (
                              <div key={j.id} className={`juego-selector ${yaEsta ? "seleccionado" : ""}`} onClick={() => !yaEsta && añadirALista(j)} title={j.name}>
                                <img src={j.cover?.url?.replace("t_thumb", "t_cover_big") || "https://via.placeholder.com/200x300"} alt={j.name} />
                                {yaEsta && <div className="numero-seleccion">✓</div>}
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="etiqueta-añadir">Sugerencias</p>
                        {sugeridos.length === 0 ? (
                          <p className="selector-vacio">Valora juegos para ver sugerencias aquí.</p>
                        ) : (
                          <div className="cuadricula-juegos cuadricula-añadir">
                            {sugeridos.map((j) => {
                              const yaEsta = listaJuegos.some((x) => String(x.igdb_id) === j.igdb_id);
                              return (
                                <div key={j.igdb_id} className={`juego-selector ${yaEsta ? "seleccionado" : ""}`} onClick={() => !yaEsta && añadirALista(j)} title={j.titulo}>
                                  <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                                  {yaEsta && <div className="numero-seleccion">✓</div>}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                    <button className="btn-confirmar-añadir" onClick={() => { setAñadirJuegoAbierto(false); setResultadosAñadir([]); setQueryAñadir(""); }}>Confirmar</button>
                  </div>
                ) : (
                  <button className="btn-editar" style={{ marginBottom: "1rem" }} onClick={() => setAñadirJuegoAbierto(true)}>+ Añadir juego</button>
                )}

                {/* Cuadrícula de juegos en la lista */}
                {listaJuegos.length === 0 ? (
                  <p className="mensaje-vacio">Lista vacía. Añade juegos con el buscador.</p>
                ) : (
                  <div className="cuadricula-juegos">
                    {listaJuegos.map((j) => (
                      <div key={j.igdb_id} className="juego-selector juego-en-lista" title={j.titulo}>
                        <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                        <button className="btn-quitar-ranura" onClick={() => eliminarDeLista(String(j.igdb_id))}>✕</button>
                      </div>
                    ))}
                  </div>
                )}
                <button className="btn-aceptar" onClick={() => setListaActiva(null)}>Aceptar</button>
              </>
            ) : (
              <>
                {/* Vista general: listado de todas las listas */}
                <div className="cabecera-seccion">
                  <h2 className="titulo-seccion">Mis Listas</h2>
                  <button className="btn-editar" onClick={abrirCrearLista}>+ Nueva</button>
                </div>
                {listas.length === 0 ? (
                  <p className="mensaje-vacio">Aún no tienes listas. ¡Crea una!</p>
                ) : (
                  <div className="cuadricula-listas">
                    {listas.map((lista) => (
                      <div key={lista.id} className="tarjeta-lista" onClick={() => abrirLista(lista)}>
                        <div className="texto-lista">
                          <h3 className="lista-nombre">{lista.nombre}</h3>
                          {lista.descripcion && <p className="descripcion-lista">{lista.descripcion}</p>}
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

        {/* ── Pestaña PENDIENTES: watchlist del usuario ── */}
        {pestanaActiva === "pendientes" && (
          <section className="seccion">
            <h2 className="titulo-seccion">Pendientes</h2>
            {pendientes.length === 0 ? (
              <p className="mensaje-vacio">No tienes juegos pendientes. Añádelos desde Descubrir.</p>
            ) : (
              <div className="cuadricula-juegos">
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

      {/* ── Modal: selector de favoritos destacados ── */}
      {selectorAbierto && (
        <div className="fondo-modal" onClick={() => setSelectorAbierto(false)}>
          <div className="modal-favoritos" onClick={(e) => e.stopPropagation()}>
            <div className="cabecera-modal-favoritos">
              <h2>Elegir Favoritos</h2>
              <button className="btn-cerrar" onClick={() => setSelectorAbierto(false)}>✕</button>
            </div>
            {/* Ranuras de selección: muestra los 4 huecos con los juegos elegidos */}
            <div className="ranuras-seleccion">
              {[0, 1, 2, 3].map((i) => {
                const j = seleccionTemp[i];
                return (
                  <div key={i} className={`ranura-seleccion ${j ? "rellena" : ""}`}>
                    {j ? (<><img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} /><button className="btn-quitar-ranura" onClick={() => alternarSeleccion(j)}>✕</button></>) : <span className="numero-ranura-vacia">{i + 1}</span>}
                  </div>
                );
              })}
            </div>
            <p className="contador-seleccion">{seleccionTemp.length}/4 seleccionados</p>
            <div className="navegacion-modal">
              <button className={`btn-tab-modal ${pestanaSelector === "resenas" ? "activo" : ""}`} onClick={() => setPestanaSelector("resenas")}>Mis valoraciones</button>
              <button className={`btn-tab-modal ${pestanaSelector === "buscar" ? "activo" : ""}`} onClick={() => setPestanaSelector("buscar")}>Buscar juego</button>
            </div>
            <div className="cuerpo-modal-favoritos">
              {/* Pestaña: juegos ya valorados por el usuario */}
              {pestanaSelector === "resenas" && (
                sugeridos.length === 0 ? <p className="selector-vacio">Aún no tienes valoraciones.</p> : (
                  <div className="cuadricula-juegos">
                    {sugeridos.map((j) => {
                      const seleccionado = seleccionTemp.some((x) => x.igdb_id === j.igdb_id);
                      const indice = seleccionTemp.findIndex((x) => x.igdb_id === j.igdb_id);
                      const bloqueado = !seleccionado && seleccionTemp.length >= 4;
                      return (
                        <div key={j.igdb_id} className={`juego-selector ${seleccionado ? "seleccionado" : ""} ${bloqueado ? "desactivado" : ""}`} onClick={() => !bloqueado && alternarSeleccion(j)} title={j.titulo}>
                          <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                          {seleccionado && <div className="numero-seleccion">{indice + 1}</div>}
                        </div>
                      );
                    })}
                  </div>
                )
              )}
              {/* Pestaña: búsqueda global de juegos */}
              {pestanaSelector === "buscar" && (
                <div className="zona-busqueda">
                  <div className="fila-busqueda">
                    <input className="input-busqueda" type="text" placeholder="Nombre del juego..." value={queryBusqueda} onChange={(e) => setQueryBusqueda(e.target.value)} onKeyDown={(e) => e.key === "Enter" && buscarJuegosGlobal()} autoFocus />
                    <button className="btn-busqueda" onClick={buscarJuegosGlobal} disabled={cargandoBusqueda}>{cargandoBusqueda ? "..." : "Buscar"}</button>
                  </div>
                  {resultadosBusqueda.length > 0 && (
                    <div className="cuadricula-juegos">
                      {resultadosBusqueda.map((j) => {
                        const jf: JuegoFav = { igdb_id: String(j.id), titulo: j.name, cover_url: normalizarPortada(j.cover?.url) };
                        const seleccionado = seleccionTemp.some((x) => x.igdb_id === jf.igdb_id);
                        const indice = seleccionTemp.findIndex((x) => x.igdb_id === jf.igdb_id);
                        const bloqueado = !seleccionado && seleccionTemp.length >= 4;
                        return (
                          <div key={jf.igdb_id} className={`juego-selector ${seleccionado ? "seleccionado" : ""} ${bloqueado ? "desactivado" : ""}`} onClick={() => !bloqueado && alternarSeleccion(jf)} title={jf.titulo}>
                            <img src={jf.cover_url || "https://via.placeholder.com/200x300"} alt={jf.titulo} />
                            {seleccionado && <div className="numero-seleccion">{indice + 1}</div>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {resultadosBusqueda.length === 0 && !cargandoBusqueda && <p className="selector-vacio">Escribe y pulsa Buscar.</p>}
                </div>
              )}
            </div>
            <button className="btn-guardar-favoritos" onClick={guardarFavoritos} disabled={guardandoFavoritos}>{guardandoFavoritos ? "Guardando..." : "Guardar Favoritos"}</button>
          </div>
        </div>
      )}

      {/* ── Modal: editar reseña existente ── */}
      {edicionResenaAbierta && resenaEditando && (
        <div className="fondo-modal" onClick={() => setEdicionResenaAbierta(false)}>
          <div className="modal-edicion" onClick={(e) => e.stopPropagation()}>
            <button className="btn-cerrar" onClick={() => setEdicionResenaAbierta(false)}>✕</button>
            <h2>Editar Valoración</h2>
            <p className="titulo-juego-edicion">{resenaEditando.titulo}</p>
            <div className="formulario-edicion">
              <div className="grupo-campo">
                <label>Puntuación {editPuntuacion > 0 && <span className="valor-puntuacion">{editPuntuacion}★</span>}</label>
                <EstrellasInteractivas value={editPuntuacion} onChange={setEditPuntuacion} />
              </div>
              <div className="grupo-campo">
                <label>Reseña <span className="opcional">(opcional — mín. 30 caracteres si escribes)</span></label>
                <textarea className="textarea-campo" value={editTexto} onChange={(e) => setEditTexto(e.target.value)} placeholder="Deja vacío para solo puntuar..." rows={4} />
                {editTexto.trim().length > 0 && editTexto.trim().length < 30 && <p className="aviso-campo">Mínimo 30 caracteres o deja vacío</p>}
              </div>
              <div className="grupo-campo">
                <label>Fecha</label>
                <input type="date" className="fecha-campo" value={editFecha} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setEditFecha(e.target.value)} />
              </div>
              <div className="botones-formulario">
                <button className="btn-guardar" onClick={guardarEdicionResena} disabled={guardandoResena || (editTexto.trim().length > 0 && editTexto.trim().length < 30)}>
                  {guardandoResena ? "Guardando..." : "Guardar"}
                </button>
                <button className="btn-eliminar-resena" onClick={() => { setEdicionResenaAbierta(false); eliminarResena(resenaEditando); }}>Eliminar valoración</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: crear o editar lista ── */}
      {modalListaAbierto && (
        <div className="fondo-modal" onClick={() => setModalListaAbierto(false)}>
          <div className="modal-edicion" onClick={(e) => e.stopPropagation()}>
            <button className="btn-cerrar" onClick={() => setModalListaAbierto(false)}>✕</button>
            <h2>{editandoLista ? "Editar Lista" : "Nueva Lista"}</h2>
            <div className="formulario-edicion">
              <div className="grupo-campo">
                <label>Nombre</label>
                <input type="text" value={listaNombre} onChange={(e) => setListaNombre(e.target.value)} placeholder="Nombre de la lista" />
              </div>
              <div className="grupo-campo">
                <label>Descripción <span className="opcional">(opcional)</span></label>
                <textarea className="textarea-campo" value={listaDesc} onChange={(e) => setListaDesc(e.target.value)} placeholder="Describe tu lista..." rows={3} />
              </div>
              <button className="btn-guardar" onClick={guardarLista} disabled={guardandoLista}>
                {guardandoLista ? "Guardando..." : editandoLista ? "Guardar Cambios" : "Crear Lista"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal: editar perfil (nombre y foto) ── */}
      {modoEdicion && (
        <div className="fondo-modal" onClick={() => setModoEdicion(false)}>
          <div className="modal-edicion" onClick={(e) => e.stopPropagation()}>
            <button className="btn-cerrar" onClick={() => setModoEdicion(false)}>✕</button>
            <h2>Editar Perfil</h2>
            <div className="formulario-edicion">
              <div className="grupo-campo">
                <label>Nombre de Usuario</label>
                <input type="text" value={editUsername} onChange={(e) => setEditUsername(e.target.value)} placeholder="Tu nombre de usuario" />
              </div>
              <div className="grupo-campo">
                <label>Foto de Perfil</label>
                <div className="subida-foto">
                  {previewFoto && <img src={previewFoto} alt="Preview" className="vista-previa-foto" />}
                  <input type="file" accept="image/*" onChange={alCambiarFoto} className="entrada-archivo" />
                  <p className="pista-foto">Máximo 5 MB</p>
                </div>
              </div>
              <button className="btn-guardar" onClick={guardarCambiosPerfil} disabled={guardandoPerfil}>
                {guardandoPerfil ? "Guardando..." : "Guardar Cambios"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
