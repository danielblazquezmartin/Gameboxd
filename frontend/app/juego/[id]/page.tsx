// Página de detalle de un juego (ruta /juego/[id]).
// Carga el juego desde IGDB vía la API Python, traduce el resumen EN→ES en background
// y muestra las reseñas de la comunidad con su promedio.
// Si hay sesión: permite reseñar, marcar como pendiente y añadir a listas.
"use client";
import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/componentes/BarNav/BarNav";
import LoginModal from "@/componentes/LoginModal/LoginModal";
import PestanaResena from "@/componentes/pestanaResena/pestanaResena";
import PendienteBtn from "@/componentes/pendientes/pendientes";
import ListasModal from "@/componentes/listas/listas";
import { aviso, avisoConfirm } from "@/lib/aviso";
import { normalizarPortada } from "@/lib/api";
import "./page.css";

// Mapa de traducción de nombres de género IGDB (inglés) a español
const GENEROS_ES: Record<string, string> = {
  "Point-and-click": "Apunta y clica",
  "Fighting": "Lucha",
  "Shooter": "Shooter",
  "Music": "Música",
  "Platform": "Plataformas",
  "Puzzle": "Puzzle",
  "Racing": "Carreras",
  "Real Time Strategy (RTS)": "Estrategia en tiempo real",
  "Role-playing (RPG)": "RPG",
  "Simulator": "Simulación",
  "Sport": "Deportes",
  "Strategy": "Estrategia",
  "Turn-based strategy (TBS)": "Estrategia por turnos",
  "Tactical": "Táctico",
  "Hack and slash/Beat 'em up": "Hack & Slash",
  "Quiz/Trivia": "Quiz/Trivia",
  "Pinball": "Pinball",
  "Adventure": "Aventura",
  "Indie": "Indie",
  "Arcade": "Arcade",
  "Visual Novel": "Novela visual",
  "Card & Board Game": "Cartas y tablero",
  "MOBA": "MOBA",
};

// Muestra una puntuación de 0–5 como estrellas, con soporte de medias estrellas (relleno al 50%)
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

export default function PaginaDetalle() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();

  const [usuario, setUsuario] = useState<any>(null);
  const [juego, setJuego] = useState<any>(null);
  const [resumenEs, setResumenEs] = useState<string>("");
  const [cargando, setCargando] = useState(true);
  const [resenas, setResenas] = useState<any[]>([]);
  const [estado, setEstado] = useState({ favorito: false, pendiente: false, resena: null as any });
  const [modalResenaAbierto, setModalResenaAbierto] = useState(false);
  const [esPendiente, setEsPendiente] = useState(false);
  const [listasAbiertas, setListasAbiertas] = useState(false);

  useEffect(() => {
    const guardado = localStorage.getItem("user");
    if (guardado) setUsuario(JSON.parse(guardado));
    cargarJuego();
    cargarResenas();
  }, [id]);

  useEffect(() => {
    if (usuario && id) cargarEstado();
  }, [usuario, id]);

  // Traduce el resumen del juego de inglés a español cada vez que cambia el juego
  useEffect(() => {
    if (!juego?.summary) return;
    setResumenEs("");
    const traducir = async () => {
      try {
        const res = await fetch(`/api/traducir?q=${encodeURIComponent(juego.summary)}`);
        const data = await res.json();
        if (data?.traducido) setResumenEs(data.traducido);
      } catch { }
    };
    traducir();
  }, [juego?.summary]);

  const cargarJuego = async () => {
    setCargando(true);
    try {
      const res = await fetch(`/api/juego/${id}`);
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
      const res = await fetch(`/api/juego/${id}/resenas`);
      const data = await res.json();
      setResenas(Array.isArray(data) ? data : []);
    } catch {
      setResenas([]);
    }
  };

  const cargarEstado = async () => {
    try {
      const res = await fetch(`/api/juego/${id}/usuario/${usuario.id}/status`);
      const data = await res.json();
      setEstado(data);
      setEsPendiente(data.pendiente);
    } catch {}
  };

  const eliminarResenaPropia = async () => {
    if (!await avisoConfirm("¿Eliminar tu reseña de este juego?")) return;
    try {
      await fetch(`/api/resenas/${usuario.id}/${estado.resena.juego_id}`, { method: "DELETE" });
      aviso("Reseña eliminada", "success");
      cargarEstado();
      cargarResenas();
    } catch { aviso("Error al eliminar la reseña", "error"); }
  };

  const alCambiarPendiente = (_igdbId: string, ahoraPendiente: boolean) => {
    setEsPendiente(ahoraPendiente);
    setEstado((prev) => ({ ...prev, pendiente: ahoraPendiente }));
  };

  const coverUrl = normalizarPortada(juego?.cover?.url) || null;
  const captura = juego?.screenshots?.[0]?.url;
  const urlFondo = captura
    ? (captura.startsWith("//") ? "https:" + captura : captura).replace("t_thumb", "t_screenshot_big")
    : coverUrl;

  if (cargando) {
    return (
      <div className="pagina-juego">
        <Navbar />
        <p className="cargando-pagina">Cargando...</p>
      </div>
    );
  }

  if (!juego) {
    return (
      <div className="pagina-juego">
        <Navbar />
        <p className="cargando-pagina">Juego no encontrado</p>
      </div>
    );
  }

  const anio = juego.first_release_date ? new Date(juego.first_release_date * 1000).getFullYear() : null;
  const desarrollador = juego.involved_companies?.length
    ? (juego.involved_companies.find((c: any) => c.developer)?.company?.name ?? juego.involved_companies[0]?.company?.name ?? null)
    : null;

  return (
    <div className="pagina-juego">
      <Navbar />

      {/* Fondo difuminado con la primera captura de pantalla o la portada del juego */}
      {urlFondo && (
        <div className="fondo">
          <img src={urlFondo} alt="" className="fondo-img" />
          <div className="fondo-degradado" />
        </div>
      )}

      <div className="contenido">
        {/* Sección principal: portada + información + acciones del usuario */}
        <div className="principal">

          {/* Portada del juego */}
          <div className="portada-wrap">
            {coverUrl ? (
              <img src={coverUrl} alt={juego.name} className="portada" />
            ) : (
              <div className="portada-vacia">{juego.name?.[0]}</div>
            )}
          </div>

          {/* Metadatos: título, año, desarrollador, géneros, resumen y plataformas */}
          <div className="info">
            <div className="titulo-fila">
              <h1 className="titulo">{juego.name}</h1>
              {anio && <span className="anio">{anio}</span>}
            </div>
            {desarrollador && (
              <p className="desarrollador">
                Desarrollado por <span>{desarrollador}</span>
              </p>
            )}
            {juego.genres?.length > 0 && (
              <div className="etiquetas">
                {juego.genres.map((g: any) => (
                  <span key={g.name} className="etiqueta etiqueta--genero">{GENEROS_ES[g.name] ?? g.name}</span>
                ))}
              </div>
            )}
            {/* El resumen se muestra traducido al español si ya está disponible, o en inglés mientras llega */}
            {juego.summary && <p className="resumen">{resumenEs || juego.summary}</p>}
            {juego.platforms?.length > 0 && (
              <div className="plataformas">
                <span className="plataformas-etiqueta">Plataformas</span>
                <div className="etiquetas">
                  {juego.platforms.map((p: any) => (
                    <span key={p.name} className="etiqueta">{p.name}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Acciones del usuario: indicadores de estado, botón de reseña y pendiente */}
          <div className="acciones">
            {usuario ? (
              <>
                {/* Indicadores visuales: en lista, pendiente, reseñado */}
                <div className="acciones-fila">
                  <button
                    className="accion accion--boton"
                    onClick={() => setListasAbiertas(true)}
                  >
                    <span className="accion-icono">☰</span>
                    <span className="accion-etiqueta">Lista</span>
                  </button>
                  <div className={`accion ${estado.pendiente ? "accion--activa" : ""}`}>
                    <span className="accion-icono">⏱</span>
                    <span className="accion-etiqueta">Pendiente</span>
                  </div>
                  <div className={`accion ${estado.resena ? "accion--activa" : ""}`}>
                    <span className="accion-icono">✏</span>
                    <span className="accion-etiqueta">Reseñado</span>
                  </div>
                </div>

                {/* Puntuación propia si ya existe una reseña */}
                {estado.resena && (
                  <div className="valoracion-propia">
                    <p className="valoracion-etiqueta">Tu puntuación</p>
                    <MostrarEstrellas rating={estado.resena.puntuacion} />
                  </div>
                )}

                <button className="btn-resena" onClick={() => setModalResenaAbierto(true)}>
                  {estado.resena ? "Editar reseña" : "+ Añadir reseña"}
                </button>
                {estado.resena && (
                  <button className="btn-eliminar" onClick={eliminarResenaPropia}>
                    Eliminar reseña
                  </button>
                )}

                {/* Botón de watchlist: añade o quita el juego de los pendientes */}
                <PendienteBtn
                  user={usuario}
                  juego={{ id, name: juego.name, cover: juego.cover }}
                  esBuscador={true}
                  isPendiente={esPendiente}
                  onToggled={alCambiarPendiente}
                />
              </>
            ) : (
              <p className="aviso-sesion">Inicia sesión para guardar tu actividad</p>
            )}
          </div>
        </div>

        {/* Sección de reseñas de la comunidad con promedio global */}
        <div className="comunidad">
          <h2 className="comunidad-titulo">
            <span className="comunidad-acento" />
            Reseñas de la comunidad
          </h2>
          {/* Promedio global calculado a partir de todas las valoraciones */}
          {resenas.length > 0 && (() => {
            const promedio = resenas.reduce((s, r) => s + Number(r.puntuacion), 0) / resenas.length;
            return (
              <div className="promedio">
                <MostrarEstrellas rating={promedio} />
                <span className="promedio-numero">{promedio.toFixed(1)}</span>
                <span className="promedio-total">({resenas.length} {resenas.length === 1 ? "valoración" : "valoraciones"})</span>
              </div>
            );
          })()}
          {resenas.length === 0 ? (
            <p className="comunidad-vacio">Aún no hay reseñas. ¡Sé el primero!</p>
          ) : (
            <div className="resenas-lista">
              {/* Cada reseña es clicable si hay sesión: navega al perfil del autor */}
              {resenas.map((r, i) => (
                <div
                  key={i}
                  className={`tarjeta-resena${usuario && r.usuario_id ? " tarjeta-resena--clicable" : ""}`}
                  onClick={() => usuario && r.usuario_id && router.push(`/usuario/${r.usuario_id}`)}
                  onTouchEnd={(e) => { if (usuario && r.usuario_id) { e.preventDefault(); router.push(`/usuario/${r.usuario_id}`); } }}
                >
                  <div className="resena-cabecera">
                    <div className="resena-avatar">
                      {r.foto_perfil ? (
                        <img src={r.foto_perfil} alt={r.username} />
                      ) : (
                        <span>{r.username?.[0]?.toUpperCase()}</span>
                      )}
                    </div>
                    <div className="resena-meta">
                      <span className="resena-usuario">@{r.username}</span>
                      <MostrarEstrellas rating={r.puntuacion} />
                    </div>
                    <span className="resena-fecha">
                      {new Date(r.fecha_creada).toLocaleDateString("es-ES", {
                        year: "numeric", month: "short", day: "numeric",
                      })}
                    </span>
                  </div>
                  {r.resena && <p className="resena-texto">{r.resena}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal de reseña: se abre al pulsar "+ Añadir reseña" o "Editar reseña" */}
      {juego && usuario && (
        <PestanaResena
          igdbId={String(id)}
          tituloJuego={juego.name}
          portadaJuego={coverUrl ?? ""}
          usuarioId={String(usuario.id)}
          abierto={modalResenaAbierto}
          onClose={() => setModalResenaAbierto(false)}
          onSubmit={() => { setEsPendiente(false); setEstado((p) => ({ ...p, pendiente: false })); cargarResenas(); cargarEstado(); }}
        />
      )}

      {/* Modal de listas: añade el juego a una lista existente o crea una nueva */}
      <ListasModal
        user={usuario}
        game={juego ? { id, name: juego.name, cover: juego.cover, _esBuscador: true } : null}
        isOpen={listasAbiertas}
        onClose={() => setListasAbiertas(false)}
      />

      <LoginModal onLogin={(u) => setUsuario(u)} />
    </div>
  );
}
