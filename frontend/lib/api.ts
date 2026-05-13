import { obtenerDelCache, guardarEnCache, agregarAColaSincronizacion, inicializarBdOffline } from "./offline";
import { hayConexion } from "./sincronizacion";
import { CREDENCIALES_DEMO, USUARIOS_DEMO, JUEGOS_DEMO, RESENAS_DEMO, SEGUIDORES_DEMO } from "./datos-demo";

export const URL_API = "/api";

/**
 * Normaliza las URLs de las imágenes de los juegos
 * Convierte URLs de thumbnail a tamaño grande
 * @param url - URL de la imagen
 * @returns URL normalizada o string vacío si es null/undefined
 */
export const normalizarPortada = (url: string | null | undefined): string => {
  if (!url) return "";
  const completa = url.startsWith("//") ? "https:" + url : url;
  return completa.replace("t_thumb", "t_cover_big");
};

/**
 * Función principal para hacer peticiones HTTP
 * Maneja caché automático para GETs y cola de sincronización para cambios offline
 * Utiliza datos de demo si no hay conexión
 * @param endpoint - URL relativa del endpoint (ej: /usuarios/10)
 * @param opciones - Opciones de fetch (método, headers, body, etc)
 * @returns Datos de la respuesta
 */
export const obtenedor = async (endpoint: string, opciones?: RequestInit) => {
  const metodo = opciones?.method || "GET";
  const claveCache = `${metodo} ${endpoint}`;

  try {
    // Intentar conectar al servidor primero
    const res = await fetch(`${URL_API}${endpoint}`, {
      ...opciones,
      headers: {
        "Content-Type": "application/json",
        ...opciones?.headers,
      },
    });

    if (!res.ok) {
      const datoError = await res.json();
      throw new Error(datoError.detail || "Error en la petición");
    }

    const datos = await res.json();

    // Guardar respuesta en caché si es una consulta GET
    if (metodo === "GET") {
      await guardarEnCache(claveCache, datos);
    }

    return datos;
  } catch (error) {
    // Si es un GET y no hay conexión, intentar usar caché local
    if (metodo === "GET" && !hayConexion()) {
      const enCache = await obtenerDelCache(claveCache);
      if (enCache) {
        console.warn(`Usando cache para: ${endpoint}`);
        return enCache;
      }

      const datoDemo = obtenerDatosDemo(endpoint);
      if (datoDemo !== null) {
        console.log(`Usando datos de demo para: ${endpoint}`);
        return datoDemo;
      }
    }

    // Si es POST/PUT/DELETE y no hay conexión, agregar a cola de sincronización
    if ((metodo === "POST" || metodo === "PUT" || metodo === "DELETE") && !hayConexion()) {
      console.log(`Agregando a cola de sincronizacion: ${metodo} ${endpoint}`);
      try {
        await agregarAColaSincronizacion(metodo, `/api${endpoint}`, JSON.parse(opciones?.body as string || "{}"));
        return { exito: true, offline: true, mensaje: "Cambio guardado localmente, se sincronizará cuando haya conexión" };
      } catch (err) {
        console.error("Error agregando a cola:", err);
        throw new Error("Error al guardar cambio localmente");
      }
    }

    throw error;
  }
};

/**
 * Obtiene datos de demostración según el endpoint solicitado
 * Se usa cuando no hay conexión y no hay datos en caché
 * @param endpoint - URL del endpoint
 * @returns Datos de demo o null si no hay datos disponibles
 */
function obtenerDatosDemo(endpoint: string): any {
  // Login - se maneja en LoginModal
  if (endpoint.includes("/auth/login")) {
    return null;
  }

  // Top 20 de juegos populares
  if (endpoint === "/populares") {
    return JUEGOS_DEMO.slice(0, 8);
  }

  // Información de un usuario específico
  if (endpoint.includes("/usuario/")) {
    const id = parseInt(endpoint.match(/\/(\d+)/)?.[1] || "0");
    return USUARIOS_DEMO.find((u) => u.id === id) || null;
  }

  // Biblioteca de juegos del usuario
  if (endpoint.includes("/biblioteca") || endpoint.includes("/juegos")) {
    return JUEGOS_DEMO;
  }

  // Reseñas de juegos
  if (endpoint.includes("/resenas")) {
    return RESENAS_DEMO;
  }

  // Información de seguidores
  if (endpoint.includes("/seguidores")) {
    return SEGUIDORES_DEMO;
  }

  return null;
}

/**
 * Inicializa la base de datos offline en el navegador del cliente
 * Se ejecuta automáticamente cuando carga la app
 */
export async function inicializarOffline() {
  try {
    await inicializarBdOffline();
    console.log("Base de datos offline inicializada");
  } catch (error) {
    console.warn("Offline DB no disponible (probablemente en servidor):", error);
  }
}