// Perfil público de otro usuario (ruta /usuario/[id]).
// El contenido completo (reseñas, favoritos, listas, pendientes) solo se muestra si el usuario logueado
// ya sigue al perfil visitado (lógica de privacidad). Si es el propio perfil, se muestra siempre.
// Todos los datos se cargan en paralelo con Promise.all al montar la página.
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/componentes/BarNav/BarNav";
import LoginModal from "@/componentes/LoginModal/LoginModal";
import { normalizarPortada } from "@/lib/api";
import "./page.css";

type Pestana = "perfil" | "resenas" | "listas" | "pendientes";
const ETIQUETAS_PESTANA: Record<Pestana, string> = { perfil: "Perfil", resenas: "Reseñas", listas: "Listas", pendientes: "Pendientes" };
const MEDIAS_ESTRELLAS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

function MostrarEstrellas({ rating }: { rating: number }) {
  return (
    <div className="estrellas">
      {[1, 2, 3, 4, 5].map((s) => {
        const full = rating >= s;
        const half = !full && rating >= s - 0.5;
        return (
          <span key={s} className="estrella-wrap">
            <span className="estrella-fondo">★</span>
            <span className="estrella-relleno" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function PaginaUsuario() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [usuarioActual, setUsuarioActual] = useState<any>(null);
  const [perfil, setPerfil] = useState<any>(null);
  const [favoritos, setFavoritos] = useState<any[]>([]);
  const [resenas, setResenas] = useState<any[]>([]);
  const [listas, setListas] = useState<any[]>([]);
  const [listaJuegos, setListaJuegos] = useState<Record<number, any[]>>({});
  const [pendientes, setPendientes] = useState<any[]>([]);
  const [siguiendo, setSiguiendo] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [pestanaActiva, setPestanaActiva] = useState<Pestana>("perfil");
  const [barraHovered, setBarraHovered] = useState<number | null>(null);
  const [filtroEstrellas, setFiltroEstrellas] = useState<number | null>(null);
  const [listaExpandida, setListaExpandida] = useState<number | null>(null);

  useEffect(() => {
    const guardado = localStorage.getItem("user");
    const u = guardado ? JSON.parse(guardado) : null;
    setUsuarioActual(u);
    if (id) cargar(u);
  }, [id]);

  const cargar = async (u: any) => {
    setCargando(true);
    try {
      const esPropio = u && String(u.id) === String(id);
      // Carga en paralelo para reducir el tiempo de espera total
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
        // Carga los juegos de cada lista también en paralelo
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
        // Si es el propio perfil, siempre puede verse el contenido
        setSiguiendo(true);
      }
    } finally {
      setCargando(false);
    }
  };

  const alternarSeguir = async () => {
    if (!usuarioActual) return;
    if (siguiendo) {
      await fetch(`/api/seguir/${usuarioActual.id}/${id}`, { method: "DELETE" });
    } else {
      await fetch("/api/seguir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seguidor_id: usuarioActual.id, seguido_id: id }),
      });
    }
    setSiguiendo(!siguiendo);
    // Actualiza el contador localmente para respuesta inmediata sin refetch
    setPerfil((p: any) => p ? { ...p, seguidores: Math.max(0, (p.seguidores ?? 0) + (siguiendo ? -1 : 1)) } : p);
  };

  // Color de fondo del avatar generado a partir del primer carácter del nombre (5 colores posibles)
  const colorAvatar = (name: string) =>
    ["#22c55e", "#3b82f6", "#8b5cf6", "#f59e0b", "#ec4899"][name?.charCodeAt(0) % 5] ?? "#22c55e";

  // Convierte un número de puntuación en texto de estrellas: 2.5 → "★★½"
  const etiquetaEstrella = (n: number) => "★".repeat(Math.floor(n)) + (n % 1 ? "½" : "");

  // Si es el propio perfil o ya sigue al usuario, se muestra el contenido completo
  const esPropio = usuarioActual && String(usuarioActual.id) === String(id);
  const puedeVerContenido = esPropio || siguiendo;
  const resenasConTexto = resenas.filter((r) => r.resena && r.resena.trim().length > 0);
  const resenasFiltradas = filtroEstrellas !== null
    ? resenas.filter((r) => Number(r.puntuacion) === filtroEstrellas)
    : resenasConTexto;
  const datosHistograma = MEDIAS_ESTRELLAS.map((star) => ({
    star, count: resenas.filter((r) => Number(r.puntuacion) === star).length,
  }));
  const maxConteo = Math.max(...datosHistograma.map((h) => h.count), 1);

  // Al pulsar una barra del histograma filtra las reseñas y salta a la pestaña correspondiente
  const pulsarHistograma = (star: number) => {
    setFiltroEstrellas(filtroEstrellas === star ? null : star);
    setPestanaActiva("resenas");
  };

  if (cargando) return <div className="pagina-usuario"><Navbar /><div className="cargando-pagina">Cargando perfil...</div></div>;
  if (!perfil) return <div className="pagina-usuario"><Navbar /><div className="cargando-pagina">Usuario no encontrado.</div></div>;

  return (
    <div className="pagina-usuario">
      <Navbar />
      <div className="contenido">

        {/* Cabecera: avatar, nombre, estadísticas y botón de seguir */}
        <div className="cabecera-perfil">
          <div className="avatar" style={{ backgroundColor: perfil.foto_perfil ? "transparent" : colorAvatar(perfil.username) }}>
            {perfil.foto_perfil
              ? <img src={perfil.foto_perfil} alt={perfil.username} />
              : <span>{perfil.username?.[0]?.toUpperCase()}</span>}
          </div>
          <div className="info-usuario">
            <h1 className="nombre-usuario">@{perfil.username}</h1>
            <div className="estadisticas">
              <div className="estadistica">
                <span className="estadistica-num">{perfil.seguidores ?? 0}</span>
                <span className="estadistica-label">Seguidores</span>
              </div>
              <div className="estadistica">
                {/* Oculta las estadísticas si el usuario no sigue al perfil (privacidad) */}
                <span className="estadistica-num">{puedeVerContenido ? (perfil.totalResenas ?? 0) : "—"}</span>
                <span className="estadistica-label">Reseñas</span>
              </div>
              <div className="estadistica">
                <span className="estadistica-num">{puedeVerContenido && perfil.promedio ? Number(perfil.promedio).toFixed(1) : "—"}</span>
                <span className="estadistica-label">Promedio</span>
              </div>
            </div>
            {usuarioActual && !esPropio && (
              <button className={`btn-seguir ${siguiendo ? "btn-seguir--activo" : ""}`} onClick={alternarSeguir}>
                {siguiendo ? "Siguiendo" : "Seguir"}
              </button>
            )}
          </div>
        </div>

        {/* Perfil privado: se muestra si no se sigue al usuario y no es el propio perfil */}
        {!puedeVerContenido ? (
          <div className="perfil-privado">
            <p className="perfil-privado-icono">🔒</p>
            <p className="perfil-privado-msg">Sigue a <strong>@{perfil.username}</strong> para ver sus reseñas y favoritos.</p>
            {usuarioActual && <button className="btn-seguir" onClick={alternarSeguir}>Seguir</button>}
          </div>
        ) : (
          <>
            {/* Barra de pestañas de navegación */}
            <div className="pestanas-nav">
              {(Object.keys(ETIQUETAS_PESTANA) as Pestana[]).map((tab) => (
                <button
                  key={tab}
                  className={`pestana-btn ${pestanaActiva === tab ? "activa" : ""}`}
                  onClick={() => setPestanaActiva(tab)}
                >
                  {ETIQUETAS_PESTANA[tab]}
                  {tab === "resenas" && filtroEstrellas !== null && <span className="pestana-punto" />}
                  {tab === "pendientes" && pendientes.length > 0 && <span className="pestana-conteo">{pendientes.length}</span>}
                </button>
              ))}
            </div>

            {/* Pestaña PERFIL: favoritos, actividad reciente e histograma */}
            {pestanaActiva === "perfil" && (
              <>
                {/* Favoritos destacados del usuario */}
                {favoritos.length > 0 && (
                  <section className="seccion">
                    <h2 className="seccion-titulo">Favoritos</h2>
                    <div className="favoritos-grid">
                      {favoritos.map((j) => (
                        <div key={j.igdb_id} className="favorito-card" title={j.titulo} onClick={() => router.push(`/juego/${j.igdb_id}`)}>
                          <img src={normalizarPortada(j.cover_url) || "https://via.placeholder.com/200x300"} alt={j.titulo} />
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                {/* Últimas 4 valoraciones */}
                {resenas.length > 0 && (
                  <section className="seccion">
                    <h2 className="seccion-titulo">Actividad Reciente</h2>
                    <div className="actividad-fila">
                      {resenas.slice(0, 4).map((r) => (
                        <div key={r.id} className="actividad-card" onClick={() => router.push(`/juego/${r.igdb_id}`)}>
                          <img src={normalizarPortada(r.cover_url) || "https://via.placeholder.com/100x150"} alt={r.titulo} />
                          <div className="actividad-meta">
                            <MostrarEstrellas rating={Number(r.puntuacion)} />
                            {r.resena?.trim().length > 0 && <span className="actividad-icono-resena">≡</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                    {resenasConTexto.length > 0 && (
                      <button className="mas-btn" onClick={() => setPestanaActiva("resenas")}>Más actividad <span>›</span></button>
                    )}
                  </section>
                )}
                {/* Histograma de distribución de puntuaciones: clicable para filtrar */}
                {resenas.length > 0 && (
                  <section className="seccion seccion-histograma">
                    <div className="histograma">
                      {datosHistograma.map(({ star, count }) => (
                        <div
                          key={star}
                          className={`histograma-barra-wrap ${filtroEstrellas === star ? "filtro-activo" : ""}`}
                          onMouseEnter={() => setBarraHovered(star)}
                          onMouseLeave={() => setBarraHovered(null)}
                          onClick={() => pulsarHistograma(star)}
                        >
                          {barraHovered === star && (
                            <div className="histograma-tooltip">{count} {count === 1 ? "val." : "vals."}</div>
                          )}
                          <div className="histograma-barra" style={{ height: `${Math.max((count / maxConteo) * 60, count > 0 ? 4 : 0)}px` }} />
                        </div>
                      ))}
                    </div>
                    <div className="histograma-etiquetas">
                      {datosHistograma.map(({ star }) => (
                        <span key={star} className="histograma-num">{star % 1 ? star : star.toFixed(0)}</span>
                      ))}
                    </div>
                    {filtroEstrellas !== null && (
                      <p className="histograma-pie">
                        Filtrando {etiquetaEstrella(filtroEstrellas)} en Reseñas
                        <button className="limpiar-filtro" onClick={() => setFiltroEstrellas(null)}>Quitar filtro</button>
                      </p>
                    )}
                  </section>
                )}
              </>
            )}

            {/* Pestaña RESEÑAS: lista de reseñas escritas, filtrable por puntuación */}
            {pestanaActiva === "resenas" && (
              <section className="seccion">
                <div className="resenas-cabecera">
                  <h2 className="seccion-titulo">Reseñas ({resenasConTexto.length})</h2>
                  {filtroEstrellas !== null && (
                    <div className="filtro-badge">
                      {etiquetaEstrella(filtroEstrellas)}
                      <button onClick={() => setFiltroEstrellas(null)}>✕</button>
                    </div>
                  )}
                </div>
                {resenasFiltradas.length === 0 ? (
                  <p className="seccion-vacia">{resenasConTexto.length === 0 ? "Este usuario no ha escrito reseñas todavía." : "No hay reseñas con esa puntuación."}</p>
                ) : (
                  <div className="resenas-pu">
                    {/* Cada reseña navega al detalle del juego al hacer click */}
                    {resenasFiltradas.map((r) => (
                      <div key={r.id} className="resena-pu" onClick={() => router.push(`/juego/${r.igdb_id}`)}>
                        <img src={normalizarPortada(r.cover_url) || "https://via.placeholder.com/100x150"} alt={r.titulo} className="resena-pu-portada" />
                        <div className="resena-pu-cuerpo">
                          <p className="resena-pu-titulo">{r.titulo}</p>
                          <MostrarEstrellas rating={Number(r.puntuacion)} />
                          <p className="resena-pu-texto">{r.resena}</p>
                          <span className="resena-pu-fecha">
                            {new Date(r.fecha_creada).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Pestaña LISTAS: acordeón de listas con miniaturas de portadas */}
            {pestanaActiva === "listas" && (
              <section className="seccion">
                <h2 className="seccion-titulo">Listas ({listas.length})</h2>
                {listas.length === 0 ? (
                  <p className="seccion-vacia">Este usuario no tiene listas todavía.</p>
                ) : (
                  <div className="listas-contenedor">
                    {listas.map((l) => {
                      const juegos = listaJuegos[l.id] ?? [];
                      const abierta = listaExpandida === l.id;
                      return (
                        <div key={l.id} className={`lista-card ${abierta ? "lista-card--abierta" : ""}`}>
                          {/* Cabecera de la lista: click para expandir/colapsar */}
                          <div className="lista-cabecera" onClick={() => setListaExpandida(abierta ? null : l.id)}>
                            <div className="lista-info">
                              <p className="lista-nombre">{l.nombre}</p>
                              {l.descripcion && <p className="lista-desc">{l.descripcion}</p>}
                              <span className="lista-conteo">{juegos.length} juego{juegos.length !== 1 ? "s" : ""}</span>
                            </div>
                            <div className="lista-derecha">
                              {/* Miniaturas de las primeras 4 portadas cuando la lista está cerrada */}
                              {!abierta && juegos.length > 0 && (
                                <div className="lista-portadas-mini">
                                  {juegos.slice(0, 4).map((j) => {
                                    const cover = normalizarPortada(j.cover_url);
                                    return (
                                      <div key={j.igdb_id} className="lista-portada-mini">
                                        {cover ? <img src={cover} alt={j.titulo} /> : <div className="favorito-placeholder">{j.titulo?.[0]}</div>}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                              <span className="lista-flecha">{abierta ? "▲" : "▼"}</span>
                            </div>
                          </div>
                          {/* Cuadrícula expandida con todos los juegos de la lista */}
                          {abierta && (
                            <div className="lista-expandida">
                              {juegos.map((j) => {
                                const cover = normalizarPortada(j.cover_url);
                                return (
                                  <div key={j.igdb_id} className="lista-expandida-portada" title={j.titulo} onClick={() => router.push(`/juego/${j.igdb_id}`)}>
                                    {cover ? <img src={cover} alt={j.titulo} /> : <div className="favorito-placeholder">{j.titulo?.[0]}</div>}
                                    <p className="lista-expandida-titulo">{j.titulo}</p>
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

            {/* Pestaña PENDIENTES: watchlist pública del usuario */}
            {pestanaActiva === "pendientes" && (
              <section className="seccion">
                <h2 className="seccion-titulo">Pendientes ({pendientes.length})</h2>
                {pendientes.length === 0 ? (
                  <p className="seccion-vacia">Este usuario no tiene juegos pendientes.</p>
                ) : (
                  <div className="favoritos-grid favoritos-grid--wrap">
                    {pendientes.map((j) => (
                      <div key={j.igdb_id} className="favorito-card" title={j.titulo} onClick={() => router.push(`/juego/${j.igdb_id}`)}>
                        {j.cover_url
                          ? <img src={normalizarPortada(j.cover_url)} alt={j.titulo} />
                          : <div className="favorito-placeholder">{j.titulo?.[0]}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}

      </div>
      <LoginModal onLogin={(u) => setUsuarioActual(u)} />
    </div>
  );
}
