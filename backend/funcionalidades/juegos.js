// Rutas de juegos: búsqueda, detalle, populares y filtros por género.
// Consume la API IGDB autenticada con OAuth de Twitch.
// La API Python interna (python-api:8000) se encarga del detalle completo del juego.
// Incluye un array JUEGOS_OFFLINE como fallback cuando Twitch/IGDB no responde.
const express = require('express');
const axios = require('axios');
const { withDb } = require('./db');
const router = express.Router();

// El token OAuth de Twitch expira cada hora; se cachea en memoria para reutilizarlo.
let cacheToken = { token: null, expiraEn: 0 };

// Fallback offline: 10 juegos fijos cuando IGDB/Twitch no está disponible.
// genres/themes son IDs de IGDB (1=Acción, 5=Shooter, 12=RPG, 13=Sim, 14=Deporte, 15=Estrategia, 31=Aventura, 32=Indie)
const JUEGOS_OFFLINE = [
    { id: '33214',  name: 'Fortnite',           box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/33214-{width}x{height}.jpg',  igdb_id: '231090', genres: [5, 31],  themes: [1] },
    { id: '27471',  name: 'Minecraft',          box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/27471-{width}x{height}.jpg',  igdb_id: '135400', genres: [31, 32], themes: []  },
    { id: '21779',  name: 'League of Legends',  box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/21779-{width}x{height}.jpg',  igdb_id: '115',    genres: [15],     themes: [1] },
    { id: '32982',  name: 'Grand Theft Auto V', box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/32982-{width}x{height}.jpg',  igdb_id: '134709', genres: [31],     themes: [1] },
    { id: '516575', name: 'Valorant',           box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/516575-{width}x{height}.jpg', igdb_id: '126459', genres: [5],      themes: [1] },
    { id: '32399',  name: 'Counter-Strike 2',   box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/32399-{width}x{height}.jpg',  igdb_id: '242408', genres: [5],      themes: [1] },
    { id: '29595',  name: 'Dota 2',             box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/29595-{width}x{height}.jpg',  igdb_id: '2963',   genres: [15],     themes: [1] },
    { id: '511224', name: 'Apex Legends',       box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/511224-{width}x{height}.jpg', igdb_id: '114795', genres: [5],      themes: [1] },
    { id: '515025', name: 'Overwatch 2',        box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/515025-{width}x{height}.jpg', igdb_id: '125174', genres: [5],      themes: [1] },
    { id: '18122',  name: 'World of Warcraft',  box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/18122-{width}x{height}.jpg',  igdb_id: '123',    genres: [12, 31], themes: [1] },
];

// Obtiene (o renueva) el token OAuth de Twitch usando client_credentials.
// Las credenciales vienen de las variables de entorno TWITCH_CLIENT_ID y TWITCH_CLIENT_SECRET.
async function obtenerTokenIgdb() {
    const ahora = Date.now() / 1000;
    if (cacheToken.token && ahora < cacheToken.expiraEn) return cacheToken.token;
    const res = await axios.post(
        `https://id.twitch.tv/oauth2/token?client_id=${process.env.TWITCH_CLIENT_ID}&client_secret=${process.env.TWITCH_CLIENT_SECRET}&grant_type=client_credentials`
    );
    cacheToken.token = res.data.access_token;
    // Se renueva 1 hora antes de expirar para evitar usar un token caducado
    cacheToken.expiraEn = ahora + (res.data.expires_in || 3600) - 3600;
    return cacheToken.token;
}

// Envía una query Apicalypse al endpoint /games de IGDB.
async function consultarIgdb(token, cuerpo) {
    return axios.post('https://api.igdb.com/v4/games', cuerpo, {
        headers: {
            'Client-ID': process.env.TWITCH_CLIENT_ID,
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'text/plain'
        }
    });
}

// GET /api/buscar/:nombre — Busca juegos en IGDB por nombre (máximo 15, ordenados por popularidad).
router.get('/buscar/:nombre', async (req, res) => {
    try {
        const token = await obtenerTokenIgdb();
        const nombre = req.params.nombre.replace(/"/g, '').replace(/\\/g, '');
        const respuesta = await consultarIgdb(token,
            `fields id, name, cover.url, first_release_date, total_rating_count; where name ~ *"${nombre}"*; sort total_rating_count desc; limit 15;`
        );
        res.json(respuesta.data);
    } catch (e) {
        console.error('Error búsqueda IGDB:', e.message, e.response?.data);
        res.status(500).json({ error: 'Error en la búsqueda' });
    }
});

// GET /api/igdb-find/:nombre — Proxy al servicio Python para resolver el igdb_id de un juego de Twitch por nombre exacto.
// Se usa al navegar desde la lista de populares de Twitch, donde el juego puede no tener igdb_id directo.
router.get('/igdb-find/:nombre', async (req, res) => {
    try {
        const respuesta = await axios.get(`http://python-api:8000/api/games/find?name=${encodeURIComponent(req.params.nombre)}`);
        res.json(respuesta.data);
    } catch {
        res.status(500).json({ error: 'Error de conexión con el servicio de búsqueda' });
    }
});

// GET /api/populares — Top 20 juegos más vistos en Twitch que tienen igdb_id válido.
// Si Twitch falla, devuelve JUEGOS_OFFLINE. Con ?offline=1 fuerza el fallback.
router.get('/populares', async (req, res) => {
    if (req.query.offline === '1') return res.json(JUEGOS_OFFLINE);
    try {
        const token = await obtenerTokenIgdb();
        const respuestaTwitch = await axios.get('https://api.twitch.tv/helix/games/top?first=100', {
            headers: { 'Client-ID': process.env.TWITCH_CLIENT_ID, 'Authorization': `Bearer ${token}` }
        });
        const verificados = respuestaTwitch.data.data
            .filter(g => g.igdb_id && g.igdb_id !== '')
            .slice(0, 20);
        res.json(verificados);
    } catch (e) {
        console.error('Error obteniendo populares, usando fallback offline:', e.message);
        res.json(JUEGOS_OFFLINE);
    }
});

// GET /api/juegos/genero/:genero_id?tipo=genres|themes — Top 20 juegos por género o theme de IGDB.
// tipo=genres usa el campo genres (ej. RPG=12), tipo=themes usa themes (ej. Acción=1).
// Si IGDB falla, filtra del array offline.
router.get('/juegos/genero/:genero_id', async (req, res) => {
    const campo = req.query.tipo === 'themes' ? 'themes' : 'genres';
    try {
        const token = await obtenerTokenIgdb();
        const respuesta = await consultarIgdb(token,
            `fields id, name, cover.url, total_rating_count; where ${campo} = (${req.params.genero_id}) & cover != null & total_rating_count > 50; sort total_rating_count desc; limit 20;`
        );
        res.json(respuesta.data);
    } catch (e) {
        console.error('Error filtro género, usando fallback offline:', e.message);
        const generoId = parseInt(req.params.genero_id);
        res.json(JUEGOS_OFFLINE.filter(j => (j[campo] || []).includes(generoId)));
    }
});

// GET /api/juego/:id — Detalle completo de un juego (proxy al servicio Python).
// El servicio Python consulta IGDB con más campos: screenshots, plataformas, compañías, etc.
router.get('/juego/:id', async (req, res) => {
    try {
        const respuesta = await axios.get(`http://python-api:8000/api/games/detail/${req.params.id}`);
        res.json(respuesta.data);
    } catch {
        res.status(500).json({ error: 'Error al obtener detalles del juego' });
    }
});

// GET /api/juego/:igdb_id/resenas — Reseñas de la comunidad para un juego (por su igdb_id).
// Join resenas → juegos → usuarios para obtener username y avatar del autor.
router.get('/juego/:igdb_id/resenas', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT r.puntuacion, r.resena, r.fecha_creada,
                    u.id AS usuario_id, u.nombre_usuario AS username, u.avatar AS foto_perfil
             FROM resenas r
             JOIN juegos j ON r.juego_id = j.id
             JOIN usuarios u ON r.usuario_id = u.id
             WHERE j.igdb_id = ?
             ORDER BY r.fecha_creada DESC`,
            [req.params.igdb_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener reseñas' });
    }
});

// GET /api/juego/:igdb_id/usuario/:usuario_id/status — Estado del usuario respecto a un juego.
// Devuelve { favorito: bool, pendiente: bool, resena: objeto|null }.
// Usado en la página de detalle para mostrar los badges y precargar la reseña.
router.get('/juego/:igdb_id/usuario/:usuario_id/status', async (req, res) => {
    const { igdb_id, usuario_id } = req.params;
    try {
        const resultado = await withDb(async (c) => {
            // Comprueba biblioteca y pendientes en paralelo
            const [[favRows], [pendRows]] = await Promise.all([
                c.execute('SELECT id FROM juegos WHERE igdb_id = ? AND usuario_id = ?', [igdb_id, usuario_id]),
                c.execute('SELECT id FROM pendientes WHERE igdb_id = ? AND usuario_id = ?', [igdb_id, usuario_id])
            ]);
            const [favRow] = favRows;
            const [pendRow] = pendRows;
            let resena = null;
            // Solo busca la reseña si el juego está en la biblioteca (la reseña se guarda por juego_id interno)
            if (favRow) {
                const [[r]] = await c.execute(
                    'SELECT puntuacion, resena, juego_id FROM resenas WHERE juego_id = ? AND usuario_id = ?',
                    [favRow.id, usuario_id]
                );
                resena = r || null;
            }
            return { favorito: !!favRow, pendiente: !!pendRow, resena };
        });
        res.json(resultado);
    } catch {
        res.status(500).json({ error: 'Error al obtener estado' });
    }
});

// GET /api/juegos/novedades — Juegos lanzados en el último mes con al menos una valoración, ordenados por popularidad.
router.get('/juegos/novedades', async (req, res) => {
    try {
        const token = await obtenerTokenIgdb();
        const ahora = Math.floor(Date.now() / 1000);
        const haceUnMes = ahora - 30 * 24 * 3600;
        const respuesta = await consultarIgdb(token,
            `fields id, name, cover.url, total_rating_count, first_release_date;
             where first_release_date >= ${haceUnMes} & first_release_date <= ${ahora} & cover != null & total_rating_count > 0;
             sort total_rating_count desc;
             limit 20;`
        );
        res.json(respuesta.data);
    } catch (e) {
        console.error('Error novedades:', e.message);
        res.status(500).json({ error: 'Error al obtener novedades' });
    }
});

// GET /api/traducir?q=texto — Proxy de traducción EN→ES usando MyMemory (gratis, sin clave).
// Para textos largos divide en fragmentos de ≤450 chars en límites de frase y los traduce en paralelo.
// Si la traducción falla, devuelve { traducido: '' } sin lanzar error al cliente.
router.get('/traducir', async (req, res) => {
    const texto = req.query.q;
    if (!texto) return res.json({ traducido: '' });
    try {
        const MAX = 450;
        const traducirFragmento = (fragmento) =>
            axios.get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(fragmento)}&langpair=en|es`)
                .then(r => r.data.responseData?.translatedText || '');

        if (texto.length <= MAX) {
            return res.json({ traducido: await traducirFragmento(texto) });
        }

        const fragmentos = [];
        let restante = texto;
        while (restante.length > MAX) {
            let corte = restante.lastIndexOf('. ', MAX);
            if (corte === -1) corte = restante.lastIndexOf(' ', MAX);
            if (corte === -1) corte = MAX;
            fragmentos.push(restante.slice(0, corte + 1).trim());
            restante = restante.slice(corte + 1).trim();
        }
        if (restante) fragmentos.push(restante);

        const partes = await Promise.all(fragmentos.map(traducirFragmento));
        res.json({ traducido: partes.join(' ') });
    } catch {
        res.json({ traducido: '' });
    }
});

module.exports = router;
