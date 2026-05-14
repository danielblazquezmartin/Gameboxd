// Datos de prueba precargados para acceso offline
// Estos datos coinciden con los usuarios y juegos definidos en sql.sql
// Se usan cuando el usuario no tiene conexión a internet

// Lista de usuarios de demostración disponibles en modo offline
export const USUARIOS_DEMO = [
  {
    id: 10,
    username: "prueba1",
    nombre_usuario: "prueba1",
    email: "prueba1@prueba.com",
    foto_perfil: "",
    avatar: "",
    creado_en: "2024-01-01T10:00:00Z",
  },
  {
    id: 11,
    username: "prueba2",
    nombre_usuario: "prueba2",
    email: "prueba2@prueba.com",
    foto_perfil: "",
    avatar: "",
    creado_en: "2024-01-02T10:00:00Z",
  },
  {
    id: 12,
    username: "prueba3",
    nombre_usuario: "prueba3",
    email: "prueba3@prueba.com",
    foto_perfil: "",
    avatar: "",
    creado_en: "2024-01-03T10:00:00Z",
  },
  {
    id: 13,
    username: "prueba4",
    nombre_usuario: "prueba4",
    email: "prueba4@prueba.com",
    foto_perfil: "",
    avatar: "",
    creado_en: "2024-01-04T10:00:00Z",
  },
  {
    id: 14,
    username: "prueba5",
    nombre_usuario: "prueba5",
    email: "prueba5@prueba.com",
    foto_perfil: "",
    avatar: "",
    creado_en: "2024-01-05T10:00:00Z",
  },
];

// Lista de juegos de demostración con sus detalles
export const JUEGOS_DEMO = [
  { id: 25, igdb_id: 231090, titulo: "Fortnite", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/33214-300x400.jpg", usuario_id: 10 },
  { id: 26, igdb_id: 135400, titulo: "Minecraft", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg", usuario_id: 10 },
  { id: 27, igdb_id: 126459, titulo: "Valorant", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/516575-300x400.jpg", usuario_id: 10 },
  { id: 56, igdb_id: 115, titulo: "League of Legends", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/21779-300x400.jpg", usuario_id: 10 },
  { id: 57, igdb_id: 134709, titulo: "Grand Theft Auto V", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg", usuario_id: 10 },
  { id: 58, igdb_id: 242408, titulo: "Counter-Strike 2", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/32399-300x400.jpg", usuario_id: 10 },
  { id: 59, igdb_id: 2963, titulo: "Dota 2", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg", usuario_id: 10 },
  { id: 60, igdb_id: 114795, titulo: "Apex Legends", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/511224-300x400.jpg", usuario_id: 10 },
  { id: 61, igdb_id: 125174, titulo: "Overwatch 2", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/515025-300x400.jpg", usuario_id: 10 },
  { id: 62, igdb_id: 123, titulo: "World of Warcraft", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/18122-300x400.jpg", usuario_id: 10 },
  { id: 28, igdb_id: 135400, titulo: "Minecraft", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/27471-300x400.jpg", usuario_id: 11 },
  { id: 29, igdb_id: 134709, titulo: "Grand Theft Auto V", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/32982-300x400.jpg", usuario_id: 11 },
  { id: 30, igdb_id: 2963, titulo: "Dota 2", cover_url: "https://static-cdn.jtvnw.net/ttv-boxart/29595-300x400.jpg", usuario_id: 11 },
];

// Lista de reseñas de demostración
export const RESENAS_DEMO = [
  {
    id: 1,
    usuario_id: 10,
    juego_id: 25,
    igdb_id: 231090,
    titulo: "Fortnite",
    puntuacion: 4.5,
    resena: "Juego muy divertido, me encanta jugar con amigos",
    fecha_creada: "2024-02-01T10:00:00Z",
  },
  {
    id: 2,
    usuario_id: 10,
    juego_id: 26,
    igdb_id: 135400,
    titulo: "Minecraft",
    puntuacion: 5,
    resena: "Masterpiece. Creatividad infinita.",
    fecha_creada: "2024-02-02T10:00:00Z",
  },
  {
    id: 3,
    usuario_id: 11,
    juego_id: 29,
    igdb_id: 134709,
    titulo: "Grand Theft Auto V",
    puntuacion: 4,
    resena: "Excelente historia y mundo abierto impresionante",
    fecha_creada: "2024-02-03T10:00:00Z",
  },
];

// Información de seguidores entre usuarios demo
export const SEGUIDORES_DEMO = [
  { seguidor_id: 11, seguido_id: 10, fecha: "2024-01-10T10:00:00Z" },
  { seguidor_id: 12, seguido_id: 10, fecha: "2024-01-11T10:00:00Z" },
  { seguidor_id: 10, seguido_id: 11, fecha: "2024-01-12T10:00:00Z" },
];

/**
 * Credenciales de login para modo offline demo
 * Contiene email y contraseña para autenticar localmente
 * Formato: { email: { password: "...", user: {...} } }
 */
export const CREDENCIALES_DEMO = {
  "prueba1@prueba.com": {
    password: "Prueba1@",
    user: USUARIOS_DEMO[0],
  },
  "prueba2@prueba.com": {
    password: "Prueba2@",
    user: USUARIOS_DEMO[1],
  },
  "prueba3@prueba.com": {
    password: "Prueba3@",
    user: USUARIOS_DEMO[2],
  },
};
