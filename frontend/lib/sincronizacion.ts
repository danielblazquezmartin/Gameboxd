// Sistema de sincronizacion offline con deteccion automatica de conectividad
// Detecta cambios en la conexion de internet y sincroniza cambios locales cuando hay conexion
import { obtenerColaSincronizacion, actualizarColaSincronizacion } from "./offline";

// Variable para rastrear si hay conexion a internet actualmente
let enLinea = typeof navigator !== "undefined" && navigator.onLine;
let sincronizandoEnProgreso = false;

/**
 * Configura los listeners para detectar cambios en la conexion de internet
 * Ejecuta sincronizacion automatica cuando vuelve la conexion
 * @param alCambiarEstado - Callback que se ejecuta cuando cambia el estado de conexion
 */
export function inicializarListenerConexion(alCambiarEstado?: (enLinea: boolean) => void) {
  if (typeof window === "undefined") return;

  // Cuando vuelve la conexion
  window.addEventListener("online", () => {
    enLinea = true;
    console.log("Conexion recuperada - iniciando sincronizacion");
    alCambiarEstado?.(true);
    sincronizarCambiosPendientes();
  });

  // Cuando se pierde la conexion
  window.addEventListener("offline", () => {
    enLinea = false;
    console.log("Sin conexion - usando cache local");
    alCambiarEstado?.(false);
  });
}

/**
 * Verifica si hay conexion a internet en este momento
 * @returns true si hay conexion, false en caso contrario
 */
export function hayConexion(): boolean {
  return enLinea;
}

/**
 * Sincroniza todos los cambios pendientes con el servidor en un lote
 * Utiliza el endpoint /api/sync para enviar todos los cambios de una vez
 */
export async function sincronizarCambiosPendientes() {
  if (sincronizandoEnProgreso || !enLinea) return;
  sincronizandoEnProgreso = true;

  try {
    const cola = await obtenerColaSincronizacion();
    if (cola.length === 0) {
      sincronizandoEnProgreso = false;
      return;
    }

    const res = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cambios: cola.map((item) => ({
          metodo: item.metodo,
          endpoint: item.endpoint,
          datos: item.datos,
        })),
      }),
    });

    if (res.ok) {
      const resultado = await res.json();

      for (const item of cola) {
        await actualizarColaSincronizacion(item.id, "sincronizado");
      }

      if (resultado.errores && resultado.errores.length > 0) {
        console.warn("Errores en sincronizacion:", resultado.errores);
      }
    } else {
      console.warn("Error en respuesta de sincronizacion");
    }
  } catch (error) {
    console.error("Error en sincronizacion:", error);
  } finally {
    sincronizandoEnProgreso = false;
  }
}

/**
 * Inicia sincronizacion automatica periodica si hay conexion
 * @param intervalo - Tiempo en milisegundos entre sincronizaciones (por defecto 30000ms = 30s)
 */
export function iniciarSincronizacionAutomatica(intervalo: number = 30000) {
  if (typeof window === "undefined") return;

  setInterval(async () => {
    if (enLinea) {
      await sincronizarCambiosPendientes();
    }
  }, intervalo);
}
