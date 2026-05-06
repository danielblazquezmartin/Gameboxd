const express = require('express');
const axios = require('axios');
const { mysql, dbConfig } = require('./db');
const router = express.Router();

async function igdbToken() {
    const res = await axios.post(
        `https://id.twitch.tv/oauth2/token?client_id=${process.env.TWITCH_CLIENT_ID}&client_secret=${process.env.TWITCH_CLIENT_SECRET}&grant_type=client_credentials`
    );
    return res.data.access_token;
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
        const query = req.params.nombre.replace(/"/g, '');
        const response = await igdbPost(token, `search "${query}"; fields id, name, cover.url, first_release_date; limit 15;`);
        res.json(response.data);
    } catch (e) {
        console.error('Error búsqueda IGDB:', e.message);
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

// Top 20 juegos en Twitch
router.get('/populares', async (req, res) => {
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
        console.error('Error obteniendo populares:', e.message);
        res.status(500).json({ error: 'Error obteniendo juegos populares' });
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
        console.error('Error filtro género:', e.message);
        res.status(500).json({ error: 'Error al filtrar por género' });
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
                    u.nombre_usuario AS username, u.avatar AS foto_perfil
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

module.exports = router;
