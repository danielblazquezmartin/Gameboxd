// Buscador principal de la página de inicio.
// Busca en paralelo juegos (IGDB) y usuarios por nombre.
// Muestra pestañas para alternar entre resultados; la pestaña activa se elige según qué tipo tuvo más resultados.
// Si el juego viene del top de Twitch (box_art_url), resuelve el igdb_id antes de navegar.
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { normalizarPortada } from "@/lib/api";
import { aviso } from "@/lib/aviso";
import "./Buscador.css";

type TipoBusqueda = "videojuegos" | "usuarios";

interface Props {
  user: any;
}

export default function Buscador({ user }: Props) {
  const router = useRouter();
  const [busqueda, setBusqueda] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [hasBuscado, setHasBuscado] = useState(false);
  const [pestana, setPestana] = useState<TipoBusqueda>("videojuegos");
  const [resultadosJuegos, setResultadosJuegos] = useState<any[]>([]);
  const [resultadosUsuarios, setResultadosUsuarios] = useState<any[]>([]);
  const [siguiendoBusqueda, setSiguiendoSearch] = useState<Set<number>>(new Set());

  const abrirDetalle = async (juego: any) => {
    if (juego.box_art_url) {
      try {
        const res = await fetch(`/api/igdb-find/${encodeURIComponent(juego.name)}`);
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const nameLower = juego.name.toLowerCase();
          const exactMatch = data.find((g: any) => g.name?.toLowerCase() === nameLower);
          router.push(`/juego/${(exactMatch || data[0]).id}`);
          return;
        }
      } catch {}
    }
    router.push(`/juego/${juego.id}`);
  };

  const buscarTodo = async () => {
    if (!busqueda.trim()) return;
    setBuscando(true);
    setHasBuscado(true);
    setResultadosJuegos([]);
    setResultadosUsuarios([]);
    try {
      const [resJuegos, resUsuarios] = await Promise.all([
        fetch(`/api/buscar/${encodeURIComponent(busqueda.trim())}`),
        fetch(`/api/usuarios/buscar?q=${encodeURIComponent(busqueda.trim())}`),
      ]);
      const juegos = await resJuegos.json();
      const usuarios = await resUsuarios.json();
      const listaJuegos = Array.isArray(juegos) ? juegos : [];
      const listaUsuarios = Array.isArray(usuarios) ? usuarios : [];
      setResultadosJuegos(listaJuegos);
      setResultadosUsuarios(listaUsuarios);
      if (listaJuegos.length > 0) setPestana("videojuegos");
      else if (listaUsuarios.length > 0) setPestana("usuarios");
      if (user && listaUsuarios.length > 0) {
        const checks = await Promise.all(
          listaUsuarios.map((u: any) =>
            fetch(`/api/seguir/${user.id}/${u.id}`)
              .then((r) => r.json())
              .then((d) => (d.siguiendo ? u.id : null))
              .catch(() => null)
          )
        );
        setSiguiendoSearch(new Set(checks.filter(Boolean)));
      }
    } catch {
      setResultadosJuegos([]);
      setResultadosUsuarios([]);
    } finally {
      setBuscando(false);
    }
  };

  const alternarSeguir = async (idDestino: number) => {
    if (!user) { aviso("Por favor, inicia sesión.", "error"); return; }
    const yaSigue = siguiendoBusqueda.has(idDestino);
    setSiguiendoSearch((prev) => {
      const next = new Set(prev);
      yaSigue ? next.delete(idDestino) : next.add(idDestino);
      return next;
    });
    try {
      if (yaSigue) {
        await fetch(`/api/seguir/${user.id}/${idDestino}`, { method: "DELETE" });
      } else {
        await fetch("/api/seguir", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seguidor_id: user.id, seguido_id: idDestino }),
        });
      }
    } catch {
      setSiguiendoSearch((prev) => {
        const next = new Set(prev);
        yaSigue ? next.add(idDestino) : next.delete(idDestino);
        return next;
      });
    }
  };

  return (
    <section className="seccion-buscador">

      {/* ── Barra de búsqueda: input de texto + botón buscar ── */}
      <div className="barra-busqueda">
        <input
          type="text"
          placeholder="Busca un juego o usuario..."
          className="campo-busqueda"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && buscarTodo()}
        />
        <button onClick={buscarTodo} disabled={buscando} className="btn-buscar">
          {buscando ? "..." : "Buscar"}
        </button>
      </div>

      {/* ── Pestañas de tipo de resultado (aparecen tras buscar) ── */}
      {hasBuscado && (
        <div className="pestanas-busqueda">
          {(["videojuegos", "usuarios"] as TipoBusqueda[]).map((t) => (
            <button
              key={t}
              onClick={() => setPestana(t)}
              className={`pestana-busqueda ${pestana === t ? "pestana-busqueda--activa" : ""}`}
            >
              {t === "videojuegos" ? "Videojuegos" : "Usuarios"}
              <span className="contador-pestana">
                {t === "videojuegos" ? resultadosJuegos.length : resultadosUsuarios.length}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* ── Cuadrícula de resultados de videojuegos ── */}
      {hasBuscado && pestana === "videojuegos" && (
        <div className="contenedor-resultados">
          {resultadosJuegos.length === 0 && !buscando ? (
            <p className="texto-vacio">No se encontraron videojuegos.</p>
          ) : (
            <div className="cuadricula-resultados">
              {resultadosJuegos.map((juego: any) => (
                <div key={juego.id} className="tarjeta-resultado" onClick={() => abrirDetalle(juego)}>
                  <img
                    src={normalizarPortada(juego.cover?.url) || "https://via.placeholder.com/300x400"}
                    alt={juego.name}
                    className="portada-resultado"
                  />
                  <div className="pie-resultado">
                    <p className="nombre-resultado">{juego.name}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Lista de resultados de usuarios ── */}
      {hasBuscado && pestana === "usuarios" && (
        <div className="lista-usuarios-resultado">
          {resultadosUsuarios.length === 0 && !buscando ? (
            <p className="texto-vacio">No se encontraron usuarios.</p>
          ) : (
            resultadosUsuarios.map((u: any) => (
              <div key={u.id} className="tarjeta-usuario-resultado">

                {/* Avatar: foto de perfil o inicial del alias */}
                <div className="avatar-usuario-resultado">
                  {u.foto_perfil ? (
                    <img src={u.foto_perfil} alt={u.username} />
                  ) : (
                    <span className="inicial-usuario-resultado">{u.username?.[0]?.toUpperCase()}</span>
                  )}
                </div>

                {/* Nombre de usuario; clic navega al perfil */}
                <p className="nombre-usuario-resultado" onClick={() => router.push(`/usuario/${u.id}`)}>
                  @{u.username}
                </p>

                {/* Botón seguir/dejar de seguir; oculto si es el propio usuario o no hay sesión */}
                {user && user.id !== u.id && (
                  <button
                    onClick={() => alternarSeguir(u.id)}
                    className={`btn-seguir ${siguiendoBusqueda.has(u.id) ? "btn-seguir--activo" : "btn-seguir--inactivo"}`}
                  >
                    {siguiendoBusqueda.has(u.id) ? "Siguiendo" : "Seguir"}
                  </button>
                )}

              </div>
            ))
          )}
        </div>
      )}

      {/* ── Botón para limpiar los resultados y volver al estado inicial ── */}
      {hasBuscado && (
        <div className="zona-aceptar">
          <button
            onClick={() => { setHasBuscado(false); setBusqueda(""); setResultadosJuegos([]); setResultadosUsuarios([]); }}
            className="btn-limpiar-busqueda"
          >
            Aceptar
          </button>
        </div>
      )}

    </section>
  );
}
