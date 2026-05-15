// Carrusel horizontal con las últimas reseñas de los usuarios que sigue el usuario logueado.
// Solo se renderiza si hay reseñas; si no hay contenido el componente devuelve null.
// Las flechas de navegación solo se muestran cuando hay contenido fuera del área visible.
"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { normalizarPortada } from "@/lib/api";
import "./SiguiendoFeed.css";

function MostrarEstrellas({ rating }: { rating: number }) {
  return (
    <div className="feed-estrellas">
      {[1, 2, 3, 4, 5].map((s) => {
        const full = rating >= s;
        const half = !full && rating >= s - 0.5;
        return (
          <span key={s} className="feed-estrella-wrap">
            <span className="feed-estrella-fondo">★</span>
            <span className="feed-estrella-relleno" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function SiguiendoFeed({ userId }: { userId: number }) {
  const router = useRouter();
  const [resenas, setResenas] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);
  const [posScroll, setPosScroll] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/siguiendo/${userId}/resenas`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => setResenas(Array.isArray(d) ? d : []))
      .catch((err) => console.error("[SiguiendoFeed]", err))
      .finally(() => setCargando(false));
  }, [userId]);

  if (cargando || resenas.length === 0) return null;

  // Desplaza el carrusel una página completa en la dirección dada
  const desplazar = (dir: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -el.clientWidth : el.clientWidth, behavior: "smooth" });
  };

  const volverAlInicio = () => {
    scrollRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  };

  // Actualiza la posición de scroll para controlar visibilidad de las flechas
  const alDesplazar = () => setPosScroll(scrollRef.current?.scrollLeft ?? 0);

  const puedeScrollIzq = posScroll > 0;
  const puedeScrollDer = scrollRef.current
    ? posScroll < scrollRef.current.scrollWidth - scrollRef.current.clientWidth - 4
    : resenas.length > 3;

  return (
    <section className="feed-seccion">

      {/* ── Título de la sección con acento de color ── */}
      <h3 className="feed-titulo">
        <span className="feed-acento" />
        Siguiendo
      </h3>

      {/* ── Carrusel: flechas laterales + pista de scroll horizontal ── */}
      <div className="feed-carrusel">
        {/* Flecha izquierda; solo visible cuando se ha desplazado hacia la derecha */}
        {puedeScrollIzq && (
          <button className="feed-flecha feed-flecha--izq" onClick={() => desplazar("left")} aria-label="Anterior">‹</button>
        )}

        {/* ── Pista de tarjetas con scroll horizontal nativo ── */}
        <div className="feed-pista" ref={scrollRef} onScroll={alDesplazar}>
          {resenas.map((r, i) => {
            const portada = normalizarPortada(r.cover_url);
            return (
              <div key={i} className="feed-card" onClick={() => router.push(`/juego/${r.igdb_id}`)}>

                {/* Portada: si no hay URL muestra la inicial del título */}
                <div className="feed-portada">
                  {portada
                    ? <img src={portada} alt={r.titulo} />
                    : <div className="feed-portada-vacia">{r.titulo?.[0]}</div>}
                </div>

                <div className="feed-cuerpo">
                  <p className="feed-juego">{r.titulo}</p>

                  {/* Avatar + nombre del usuario; clic navega al perfil (stopPropagation evita ir al juego) */}
                  <div className="feed-usuario" onClick={(e) => { e.stopPropagation(); router.push(`/usuario/${r.usuario_id}`); }}>
                    <div className="feed-avatar">
                      {r.foto_perfil
                        ? <img src={r.foto_perfil} alt={r.username} />
                        : <span>{r.username?.[0]?.toUpperCase()}</span>}
                    </div>
                    <span className="feed-nombre">@{r.username}</span>
                  </div>

                  {/* Estrellas de valoración con soporte de medias estrellas */}
                  <MostrarEstrellas rating={Number(r.puntuacion)} />

                  {/* Texto de la reseña; solo si el usuario escribió una */}
                  {r.resena && <p className="feed-resena">{r.resena}</p>}
                </div>

              </div>
            );
          })}
        </div>

        {/* Flecha derecha; solo visible cuando hay contenido oculto a la derecha */}
        {puedeScrollDer && (
          <button className="feed-flecha feed-flecha--der" onClick={() => desplazar("right")} aria-label="Siguiente">›</button>
        )}
      </div>

      {/* ── Botón para volver al inicio del carrusel; solo visible tras desplazarse ── */}
      {posScroll > 0 && (
        <div className="feed-pie">
          <button className="feed-volver" onClick={volverAlInicio}>↑ Volver al más reciente</button>
        </div>
      )}

    </section>
  );
}
