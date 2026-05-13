// Sistema de caché offline con IndexedDB
// Maneja almacenamiento local, sincronización y detección de conectividad

// Base de datos para almacenar caché y cambios offline
let bd: IDBDatabase | null = null;
const NOMBRE_BD = "gameboxd-offline";
const VERSION_BD = 1;
const ALMACENES = {
  cache_api: "cache_api",
  cola_sincronizacion: "cola_sincronizacion",
  datos_usuario: "datos_usuario",
};

/**
 * Inicializa la base de datos IndexedDB para almacenar caché de API y cambios offline
 * @returns Promesa que resuelve con la instancia de la base de datos
 */
export async function inicializarBdOffline() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(NOMBRE_BD, VERSION_BD);

    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      bd = req.result;
      resolve(bd);
    };

    req.onupgradeneeded = (event) => {
      const database = (event.target as IDBOpenDBRequest).result;

      // Almacén para guardar en caché las respuestas de la API
      if (!database.objectStoreNames.contains(ALMACENES.cache_api)) {
        database.createObjectStore(ALMACENES.cache_api, { keyPath: "url" });
      }

      // Almacén para almacenar cambios realizados sin conexión que necesitan sincronizarse
      if (!database.objectStoreNames.contains(ALMACENES.cola_sincronizacion)) {
        const almacenSync = database.createObjectStore(ALMACENES.cola_sincronizacion, { keyPath: "id", autoIncrement: true });
        almacenSync.createIndex("estado", "estado", { unique: false });
      }

      // Almacén para guardar datos del usuario logueado
      if (!database.objectStoreNames.contains(ALMACENES.datos_usuario)) {
        database.createObjectStore(ALMACENES.datos_usuario, { keyPath: "clave" });
      }
    };
  });
}

/**
 * Guarda una respuesta de la API en el caché local con un tiempo de vida (TTL)
 * @param url - URL del endpoint que fue consultado
 * @param datos - Datos devueltos por la API
 * @param tiempoVida - Tiempo en milisegundos antes de que el caché expire (por defecto 1 hora)
 */
export async function guardarEnCache(url: string, datos: any, tiempoVida: number = 3600000) {
  if (!bd) await inicializarBdOffline();
  const almacen = bd!.transaction([ALMACENES.cache_api], "readwrite").objectStore(ALMACENES.cache_api);
  almacen.put({
    url,
    datos,
    fecha: Date.now(),
    tiempoVida, // milisegundos
  });
}

/**
 * Obtiene datos del caché si existen y no han expirado
 * @param url - URL del endpoint
 * @returns Los datos cacheados o null si no existen o expiraron
 */
export async function obtenerDelCache(url: string): Promise<any | null> {
  if (!bd) await inicializarBdOffline();
  return new Promise((resolve) => {
    const almacen = bd!.transaction([ALMACENES.cache_api], "readonly").objectStore(ALMACENES.cache_api);
    const req = almacen.get(url);

    req.onsuccess = () => {
      const item = req.result;
      if (!item) {
        resolve(null);
        return;
      }

      // Verificar si el tiempo de vida del caché ya expiró
      const ahora = Date.now();
      if (ahora - item.fecha > item.tiempoVida) {
        // Eliminar caché expirado
        const almacenDel = bd!.transaction([ALMACENES.cache_api], "readwrite").objectStore(ALMACENES.cache_api);
        almacenDel.delete(url);
        resolve(null);
      } else {
        resolve(item.datos);
      }
    };
  });
}

/**
 * Agrega un cambio (crear, actualizar, eliminar) a la cola de sincronización
 * Estos cambios se enviarán al servidor cuando vuelva la conexión
 * @param metodo - Método HTTP (POST, PUT, DELETE)
 * @param endpoint - URL del endpoint a sincronizar
 * @param datos - Datos del cambio a sincronizar
 * @returns ID del cambio agregado
 */
export async function agregarAColaSincronizacion(metodo: string, endpoint: string, datos: any) {
  if (!bd) await inicializarBdOffline();
  return new Promise<number>((resolve, reject) => {
    const almacen = bd!.transaction([ALMACENES.cola_sincronizacion], "readwrite").objectStore(ALMACENES.cola_sincronizacion);
    const req = almacen.add({
      metodo,
      endpoint,
      datos,
      fecha: Date.now(),
      estado: "pendiente", // pendiente, sincronizado, fallido
      intentos: 0,
    });

    req.onsuccess = () => resolve(req.result as number);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Obtiene todos los cambios pendientes de sincronización con el servidor
 * @returns Array de cambios pendientes
 */
export async function obtenerColaSincronizacion() {
  if (!bd) await inicializarBdOffline();
  return new Promise<any[]>((resolve, reject) => {
    const almacen = bd!.transaction([ALMACENES.cola_sincronizacion], "readonly").objectStore(ALMACENES.cola_sincronizacion);
    const indice = almacen.index("estado");
    const req = indice.getAll("pendiente");

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Actualiza el estado de un cambio en la cola de sincronización
 * @param id - ID del cambio en la cola
 * @param estado - Nuevo estado (pendiente, sincronizado, fallido)
 * @param intentos - Número de intentos de sincronización
 */
export async function actualizarColaSincronizacion(id: number, estado: "pendiente" | "sincronizado" | "fallido", intentos?: number) {
  if (!bd) await inicializarBdOffline();
  return new Promise<void>((resolve, reject) => {
    const almacen = bd!.transaction([ALMACENES.cola_sincronizacion], "readwrite").objectStore(ALMACENES.cola_sincronizacion);
    const req = almacen.get(id);

    req.onsuccess = () => {
      const item = req.result;
      if (item) {
        item.estado = estado;
        if (intentos !== undefined) item.intentos = intentos;
        almacen.put(item);
        resolve();
      }
    };
    req.onerror = () => reject(req.error);
  });
}

/**
 * Guarda datos del usuario logueado para acceso rápido offline
 * @param clave - Identificador para los datos (ej: 'usuario_actual')
 * @param datos - Datos del usuario a guardar
 */
export async function guardarDatosUsuario(clave: string, datos: any) {
  if (!bd) await inicializarBdOffline();
  return new Promise<void>((resolve, reject) => {
    const almacen = bd!.transaction([ALMACENES.datos_usuario], "readwrite").objectStore(ALMACENES.datos_usuario);
    almacen.put({ clave, datos, fecha: Date.now() });
    almacen.transaction.oncomplete = () => resolve();
    almacen.transaction.onerror = () => reject();
  });
}

/**
 * Obtiene datos del usuario guardados localmente
 * @param clave - Identificador de los datos
 * @returns Los datos del usuario o null si no existen
 */
export async function obtenerDatosUsuario(clave: string): Promise<any | null> {
  if (!bd) await inicializarBdOffline();
  return new Promise((resolve) => {
    const almacen = bd!.transaction([ALMACENES.datos_usuario], "readonly").objectStore(ALMACENES.datos_usuario);
    const req = almacen.get(clave);

    req.onsuccess = () => {
      resolve(req.result?.datos || null);
    };
  });
}

/**
 * Limpia toda la base de datos offline (caché, cola de sincronización y datos de usuario)
 * Útil para cerrar sesión completamente
 */
export async function limpiarBdOffline() {
  if (!bd) await inicializarBdOffline();
  return new Promise<void>((resolve) => {
    const almacenes = [ALMACENES.cache_api, ALMACENES.cola_sincronizacion, ALMACENES.datos_usuario];
    let completados = 0;

    almacenes.forEach((nombreAlmacen) => {
      const almacen = bd!.transaction([nombreAlmacen], "readwrite").objectStore(nombreAlmacen);
      almacen.clear();
      almacen.transaction.oncomplete = () => {
        completados++;
        if (completados === almacenes.length) resolve();
      };
    });
  });
}
