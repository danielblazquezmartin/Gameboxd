const express = require('express');
const axios = require('axios');
const { mysql, dbConfig } = require('./db');
const router = express.Router();

let _tokenCache = { token: null, expiresAt: 0 };

// Fallback offline: 10 juegos fijos cuando IGDB/Twitch no está disponible
// genres: IDs de género IGDB | themes: IDs de theme IGDB (1=Acción, 5=Shooter, 12=RPG, 13=Sim, 14=Deporte, 15=Estrategia, 31=Aventura, 32=Indie)
const JUEGOS_OFFLINE = [
    { id: '33214',  name: 'Fortnite',          box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/33214-{width}x{height}.jpg',  igdb_id: '231090', genres: [5, 31],  themes: [1] },
    { id: '27471',  name: 'Minecraft',         box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/27471-{width}x{height}.jpg',  igdb_id: '135400', genres: [31, 32], themes: []  },
    { id: '21779',  name: 'League of Legends', box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/21779-{width}x{height}.jpg',  igdb_id: '115',    genres: [15],     themes: [1] },
    { id: '32982',  name: 'Grand Theft Auto V',box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/32982-{width}x{height}.jpg',  igdb_id: '134709', genres: [31],     themes: [1] },
    { id: '516575', name: 'Valorant',          box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/516575-{width}x{height}.jpg', igdb_id: '126459', genres: [5],      themes: [1] },
    { id: '32399',  name: 'Counter-Strike 2',  box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/32399-{width}x{height}.jpg',  igdb_id: '242408', genres: [5],      themes: [1] },
    { id: '29595',  name: 'Dota 2',            box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/29595-{width}x{height}.jpg',  igdb_id: '2963',   genres: [15],     themes: [1] },
    { id: '511224', name: 'Apex Legends',      box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/511224-{width}x{height}.jpg', igdb_id: '114795', genres: [5],      themes: [1] },
    { id: '515025', name: 'Overwatch 2',       box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/515025-{width}x{height}.jpg', igdb_id: '125174', genres: [5],      themes: [1] },
    { id: '18122',  name: 'World of Warcraft', box_art_url: 'https://static-cdn.jtvnw.net/ttv-boxart/18122-{width}x{height}.jpg',  igdb_id: '123',    genres: [12, 31], themes: [1] },
];

async function igdbToken() {
    const now = Date.now() / 1000;
    if (_tokenCache.token && now < _tokenCache.expiresAt) return _tokenCache.token;
    const res = await axios.post(
        `https://id.twitch.tv/oauth2/token?client_id=${process.env.TWITCH_CLIENT_ID}&client_secret=${process.env.TWITCH_CLIENT_SECRET}&grant_type=client_credentials`
    );
    _tokenCache.token = res.data.access_token;
    _tokenCache.expiresAt = now + (res.data.expires_in || 3600) - 3600;
    return _tokenCache.token;
}

async function igdbPost(token, body) {
    return axios.post('https://api.igdb.com/v4/games', body, {
        headers: {
            'Client-ID': process.env.TWITCH_CLIENT_ID,
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'text/plain'
        }
    });
}

// Buscar juegos por nombre
router.get('/buscar/:nombre', async (req, res) => {
    try {
        const token = await igdbToken();
        const query = req.params.nombre.replace(/"/g, '').replace(/\\/g, '');
        const response = await igdbPost(token,
            `fields id, name, cover.url, first_release_date, total_rating_count; where name ~ *"${query}"*; sort total_rating_count desc; limit 15;`
        );
        res.json(response.data);
    } catch (e) {
        console.error('Error búsqueda IGDB:', e.message, e.response?.data);
        res.status(500).json({ error: 'Error en la búsqueda' });
    }
});

// Encontrar juego por nombre exacto (mapeo Twitch → IGDB)
router.get('/igdb-find/:nombre', async (req, res) => {
    try {
        const response = await axios.get(`http://python-api:8000/api/games/find?name=${encodeURIComponent(req.params.nombre)}`);
        res.json(response.data);
    } catch (e) {
        res.status(500).json({ error: 'Error de conexión con el servicio de búsqueda' });
    }
});

// Top 20 juegos en Twitch (con fallback offline)
router.get('/populares', async (req, res) => {
    if (req.query.offline === '1') return res.json(JUEGOS_OFFLINE);
    try {
        const token = await igdbToken();
        const gamesRes = await axios.get('https://api.twitch.tv/helix/games/top?first=100', {
            headers: {
                'Client-ID': process.env.TWITCH_CLIENT_ID,
                'Authorization': `Bearer ${token}`
            }
        });
        const verificados = gamesRes.data.data
            .filter(g => g.igdb_id && g.igdb_id !== '')
            .slice(0, 20);
        res.json(verificados);
    } catch (e) {
        console.error('Error obteniendo populares, usando fallback offline:', e.message);
        res.json(JUEGOS_OFFLINE);
    }
});

// Top juegos por género o theme de IGDB
router.get('/juegos/genero/:genero_id', async (req, res) => {
    const campo = req.query.tipo === 'themes' ? 'themes' : 'genres';
    try {
        const token = await igdbToken();
        const response = await igdbPost(token,
            `fields id, name, cover.url, total_rating_count; where ${campo} = (${req.params.genero_id}) & cover != null & total_rating_count > 50; sort total_rating_count desc; limit 20;`
        );
        res.json(response.data);
    } catch (e) {
        console.error('Error filtro género, usando fallback offline:', e.message);
        const generoId = parseInt(req.params.genero_id);
        const filtrados = JUEGOS_OFFLINE.filter(j => (j[campo] || []).includes(generoId));
        res.json(filtrados);
    }
});

// Detalle de juego (proxy a Python/IGDB)
router.get('/juego/:id', async (req, res) => {
    try {
        const response = await axios.get(`http://python-api:8000/api/games/detail/${req.params.id}`);
        res.json(response.data);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener detalles del juego' });
    }
});

// Reseñas de la comunidad para un juego (por igdb_id)
router.get('/juego/:igdb_id/resenas', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT r.puntuacion, r.resena, r.fecha_creada,
                    u.id AS usuario_id, u.nombre_usuario AS username, u.avatar AS foto_perfil
             FROM resenas r
             JOIN juegos j ON r.juego_id = j.id
             JOIN usuarios u ON r.usuario_id = u.id
             WHERE j.igdb_id = ?
             ORDER BY r.fecha_creada DESC`,
            [req.params.igdb_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener reseñas' });
    } finally {
        if (connection) await connection.end();
    }
});

// Estado del usuario para un juego (favorito, pendiente, reseña)
router.get('/juego/:igdb_id/usuario/:usuario_id/status', async (req, res) => {
    const { igdb_id, usuario_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [[favRows], [pendRows]] = await Promise.all([
            connection.execute('SELECT id FROM juegos WHERE igdb_id = ? AND usuario_id = ?', [igdb_id, usuario_id]),
            connection.execute('SELECT id FROM pendientes WHERE igdb_id = ? AND usuario_id = ?', [igdb_id, usuario_id])
        ]);
        const [favRow] = favRows;
        const [pendRow] = pendRows;
        let resena = null;
        if (favRow) {
            const [[r]] = await connection.execute(
                'SELECT puntuacion, resena, juego_id FROM resenas WHERE juego_id = ? AND usuario_id = ?',
                [favRow.id, usuario_id]
            );
            resena = r || null;
        }
        res.json({ favorito: !!favRow, pendiente: !!pendRow, resena });
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener estado' });
    } finally {
        if (connection) await connection.end();
    }
});

// Novedades: juegos más populares del último mes
router.get('/juegos/novedades', async (req, res) => {
    try {
        const token = await igdbToken();
        const ahora = Math.floor(Date.now() / 1000);
        const haceUnMes = ahora - 30 * 24 * 3600;
        const response = await igdbPost(token,
            `fields id, name, cover.url, total_rating_count, first_release_date;
             where first_release_date >= ${haceUnMes} & first_release_date <= ${ahora} & cover != null & total_rating_count > 0;
             sort total_rating_count desc;
             limit 20;`
        );
        res.json(response.data);
    } catch (e) {
        console.error('Error novedades:', e.message);
        res.status(500).json({ error: 'Error al obtener novedades' });
    }
});

// Proxy de traducción (evita bloqueos CORS/WebView en móvil)
router.get('/traducir', async (req, res) => {
    const texto = req.query.q;
    if (!texto) return res.json({ traducido: '' });
    try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=es&dt=t&q=${encodeURIComponent(texto)}`;
        const response = await axios.get(url);
        const partes = response.data[0];
        const traducido = Array.isArray(partes) ? partes.map(p => p[0]).join('') : '';
        res.json({ traducido });
    } catch (e) {
        res.json({ traducido: '' });
    }
});

module.exports = router;
