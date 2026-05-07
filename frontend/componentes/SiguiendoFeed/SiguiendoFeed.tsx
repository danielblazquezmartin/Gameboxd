"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { normCover } from "@/lib/api";
import "./SiguiendoFeed.css";

function HalfStarDisplay({ rating }: { rating: number }) {
  return (
    <div className="sf-stars">
      {[1, 2, 3, 4, 5].map((s) => {
        const full = rating >= s;
        const half = !full && rating >= s - 0.5;
        return (
          <span key={s} className="sf-star-wrap">
            <span className="sf-star-bg">★</span>
            <span className="sf-star-fg" style={{ width: full ? "100%" : half ? "50%" : "0%" }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

const CARD_WIDTH = 0; // calculado desde el contenedor

export default function SiguiendoFeed({ userId }: { userId: number }) {
  const router = useRouter();
  const [resenas, setResenas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scrollPos, setScrollPos] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/siguiendo/${userId}/resenas`)
      .then((r) => r.json())
      .then((d) => setResenas(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId]);

  if (loading || resenas.length === 0) return null;

  const scroll = (dir: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = el.clientWidth;
    el.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
  };

  const volverAlInicio = () => {
    scrollRef.current?.scrollTo({ left: 0, behavior: "smooth" });
  };

  const handleScroll = () => {
    setScrollPos(scrollRef.current?.scrollLeft ?? 0);
  };

  const canScrollLeft = scrollPos > 0;
  const canScrollRight = scrollRef.current
    ? scrollPos < scrollRef.current.scrollWidth - scrollRef.current.clientWidth - 4
    : resenas.length > 3;

  return (
    <section className="sf-section">
      <h3 className="sf-title">
        <span className="sf-accent" />
        Siguiendo
      </h3>

      <div className="sf-carousel-wrap">
        {canScrollLeft && (
          <button className="sf-arrow sf-arrow--left" onClick={() => scroll("left")} aria-label="Anterior">
            ‹
          </button>
        )}

        <div
          className="sf-track"
          ref={scrollRef}
          onScroll={handleScroll}
        >
          {resenas.map((r, i) => {
            const cover = normCover(r.cover_url);
            return (
              <div key={i} className="sf-card" onClick={() => router.push(`/juego/${r.igdb_id}`)}>
                <div className="sf-cover">
                  {cover
                    ? <img src={cover} alt={r.titulo} />
                    : <div className="sf-cover-placeholder">{r.titulo?.[0]}</div>}
                </div>
                <div className="sf-body">
                  <p className="sf-juego">{r.titulo}</p>
                  <div className="sf-user" onClick={(e) => { e.stopPropagation(); router.push(`/usuario/${r.usuario_id}`); }}>
                    <div className="sf-avatar">
                      {r.foto_perfil
                        ? <img src={r.foto_perfil} alt={r.username} />
                        : <span>{r.username?.[0]?.toUpperCase()}</span>}
                    </div>
                    <span className="sf-username">@{r.username}</span>
                  </div>
                  <HalfStarDisplay rating={Number(r.puntuacion)} />
                  {r.resena && <p className="sf-resena">{r.resena}</p>}
                </div>
              </div>
            );
          })}
        </div>

        {canScrollRight && (
          <button className="sf-arrow sf-arrow--right" onClick={() => scroll("right")} aria-label="Siguiente">
            ›
          </button>
        )}
      </div>

      {scrollPos > 0 && (
        <div className="sf-footer">
          <button className="sf-volver" onClick={volverAlInicio}>
            ↑ Volver al más reciente
          </button>
        </div>
      )}
    </section>
  );
}
