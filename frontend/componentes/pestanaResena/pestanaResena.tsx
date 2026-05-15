// Modal de reseña y valoración.
// Permite puntuar un juego de 0.5 a 5★ con medias estrellas y escribir opcionalmente un texto.
// Al abrirse registra el juego en la biblioteca si no estaba (POST /favoritos) y precarga la reseña
// existente para que el formulario funcione igual para crear que para editar.
'use client';

import { useState, useEffect, type MouseEvent } from 'react';
import { aviso } from '@/lib/aviso';
import './pestanaResena.css';

interface PestanaResenaProps {
  igdbId: string;
  tituloJuego: string;
  portadaJuego: string;
  usuarioId: string;
  abierto: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

function CalificadorEstrellas({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [resaltado, setResaltado] = useState<number | null>(null);
  const muestra = resaltado ?? value;

  const calcularValor = (e: MouseEvent<HTMLSpanElement>, star: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return e.clientX - rect.left < rect.width / 2 ? star - 0.5 : star;
  };

  return (
    <div className="estrellas-selector" onMouseLeave={() => setResaltado(null)}>
      {[1, 2, 3, 4, 5].map((s) => {
        const full = muestra >= s;
        const half = !full && muestra >= s - 0.5;
        return (
          <span
            key={s}
            className="estrella-interactiva"
            onMouseMove={(e) => setResaltado(calcularValor(e, s))}
            onClick={(e) => onChange(calcularValor(e, s))}
          >
            <span className="estrella-fondo">★</span>
            <span className="estrella-relleno" style={{ width: full ? '100%' : half ? '50%' : '0%' }}>★</span>
          </span>
        );
      })}
    </div>
  );
}

export default function PestanaResena({
  igdbId, tituloJuego, portadaJuego, usuarioId, abierto, onClose, onSubmit
}: PestanaResenaProps) {
  const [puntuacion, setPuntuacion] = useState(0);
  const [resena, setResena] = useState('');
  const [fecha, setFecha] = useState(() => new Date().toISOString().split('T')[0]);
  const [modoResena, setModoResena] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [errorForm, setErrorForm] = useState('');
  const [resenaExistente, setResenaExistente] = useState<any>(null);
  const [juegoId, setJuegoId] = useState<number | null>(null);

  useEffect(() => {
    if (abierto && igdbId && usuarioId) {
      guardarJuegoYCargarResena();
    }
  }, [abierto, igdbId, usuarioId]);

  // Registra el juego en la biblioteca (idempotente) y precarga la reseña si ya existe
  const guardarJuegoYCargarResena = async () => {
    setErrorForm('');
    try {
      const favRes = await fetch('/api/favoritos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ titulo: tituloJuego, igdb_id: Number(igdbId), cover_url: portadaJuego, usuario_id: Number(usuarioId) })
      });
      if (favRes.status === 401) {
        localStorage.removeItem("user");
        window.dispatchEvent(new CustomEvent("userChanged"));
        setErrorForm("Sesión expirada. Por favor, inicia sesión de nuevo.");
        onClose();
        return;
      }
      const favData = await favRes.json();
      if (!favRes.ok || !favData.id) {
        setErrorForm("No se pudo sincronizar el ID del juego.");
        return;
      }
      setJuegoId(favData.id);
      const resenaRes = await fetch(`/api/resenas/${usuarioId}/${favData.id}`);
      if (resenaRes.ok) {
        const data = await resenaRes.json();
        if (data?.puntuacion) {
          setResenaExistente(data);
          setPuntuacion(data.puntuacion);
          const tieneTexto = data.resena?.trim().length > 0;
          setResena(tieneTexto ? data.resena : '');
          setModoResena(tieneTexto);
          if (data.fecha_creada) setFecha(data.fecha_creada.split('T')[0]);
        }
      }
    } catch {
      setErrorForm("Error de conexión al servidor local.");
    }
  };

  const enviar = async () => {
    if (puntuacion === 0) { setErrorForm('Por favor, selecciona una puntuación.'); return; }
    if (modoResena && resena.length < 30) { setErrorForm('La reseña debe tener al menos 30 caracteres.'); return; }
    if (!juegoId) { setErrorForm('Error: El juego no está registrado.'); return; }
    setCargando(true);
    setErrorForm('');
    try {
      const respuesta = await fetch('/api/resenas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario_id: Number(usuarioId), juego_id: Number(juegoId), puntuacion, resena: modoResena ? resena : '', fecha })
      });
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(resultado.error || 'Error al guardar');
      // Elimina el pendiente si existía (fallo silencioso si no existe)
      fetch(`/api/pendientes/${usuarioId}/${igdbId}`, { method: 'DELETE' }).catch(() => {});
      aviso(resenaExistente ? '¡Actualizado!' : modoResena ? '¡Reseña publicada!' : '¡Puntuación guardada!', 'success');
      onSubmit();
      onClose();
    } catch (err: any) {
      setErrorForm(err.message || 'Error al conectar.');
    } finally {
      setCargando(false);
    }
  };

  if (!abierto) return null;

  return (
    <div className="fondo-modal">
      {/* ── Tarjeta central del modal ── */}
      <div className="contenido-modal">

        {/* ── Botón de cierre (×) ── */}
        <button className="btn-cerrar" onClick={onClose}>&times;</button>

        {/* ── Cabecera: portada del juego + título + indicador de edición ── */}
        <div className="cabecera-modal">
          {portadaJuego && <img src={portadaJuego} alt={tituloJuego} className="portada-modal" />}
          <h2>{tituloJuego}</h2>
          {resenaExistente && <p className="indicador-edicion">✏️ Editando valoración guardada</p>}
        </div>

        {/* ── Selector de modo: con texto de reseña o solo puntuación ── */}
        <div className="selector-modo">
          <button className={`btn-modo ${modoResena ? 'activo' : ''}`} onClick={() => setModoResena(true)}>Con reseña</button>
          <button className={`btn-modo ${!modoResena ? 'activo' : ''}`} onClick={() => setModoResena(false)}>Solo puntuar</button>
        </div>

        {/* ── Sección de puntuación con medias estrellas ── */}
        <div className="seccion-puntuacion">
          <label>Puntuación {puntuacion > 0 && <span className="valor-puntuacion">{puntuacion} ★</span>}</label>
          <CalificadorEstrellas value={puntuacion} onChange={setPuntuacion} />
        </div>

        {/* ── Texto de reseña (visible solo en modo con reseña) o aviso de solo puntuación ── */}
        {modoResena ? (
          <div className="seccion-resena">
            <label htmlFor="resena">Tu opinión</label>
            <textarea id="resena" value={resena} onChange={(e) => setResena(e.target.value)} placeholder="Mínimo 30 caracteres..." />
            <div className="pie-resena">
              <span className={`contador-caracteres ${resena.length < 30 ? 'insuficiente' : 'suficiente'}`}>{resena.length}/30 caracteres</span>
            </div>
          </div>
        ) : (
          <p className="aviso-solo-puntuacion">Solo se guardará la puntuación. No aparecerá en el diario.</p>
        )}

        {/* ── Selector de fecha en que se jugó ── */}
        <div className="seccion-fecha">
          <label htmlFor="fecha">Fecha</label>
          <input
            id="fecha"
            type="date"
            value={fecha}
            max={new Date().toISOString().split('T')[0]}
            onChange={(e) => setFecha(e.target.value)}
            className="campo-fecha"
          />
        </div>

        {/* ── Mensaje de error de validación o de servidor ── */}
        {errorForm && <div className="caja-error">{errorForm}</div>}

        {/* ── Botón de envío; desactivado mientras carga o la validación falla ── */}
        <button
          className="btn-enviar"
          onClick={enviar}
          disabled={cargando || puntuacion === 0 || (modoResena && resena.length < 30)}
        >
          {cargando ? 'Guardando...' : resenaExistente ? 'Actualizar' : modoResena ? 'Publicar reseña' : 'Guardar puntuación'}
        </button>

      </div>
    </div>
  );
}
