const express = require('express');
const cors = require('cors');
const axios = require('axios');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
app.use(cors());
// Aumentamos el límite porque las fotos van en base64 y pueden ser pesadas
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

const dbConfig = {
    host: 'host.docker.internal',
    user: 'root',
    password: '',
    database: 'gameboxd',
    port: 3306
};

// FUNCIÓN AUXILIAR: Validar si es un videojuego
const esVideojuego = (nombre) => {
    const palabrasClaveFiltro = [
        'chatting', 'chat', 'music', 'art', 'drawing', 'podcast', 'talk',
        'sports', 'travel', 'food', 'drink', 'asmr', 'slots', 'casino',
        'outdoor', 'pool', 'hot tub', 'beach', 'events', 'special',
        'fishing', 'fitness', 'yoga', 'cooking', 'animals', 'crypto',
        'stock', 'finance', 'news', 'politics', 'religion', 'science',
        'technology', 'software', 'hardware', 'dating', 'just chatting',
        'irl', 'real life', 'stream'
    ];

    const nombreLower = nombre.toLowerCase();
    return !palabrasClaveFiltro.some(palabra => nombreLower.includes(palabra));
};

// RUTA: Buscar juegos (Proxy a Python)
app.get('/api/buscar/:nombre', async (req, res) => {
    try {
        const { nombre } = req.params;
        const response = await axios.get(`http://python-api:8000/api/games/search?q=${nombre}`);
        res.json(response.data);
    } catch (e) {
        res.status(500).json({ error: "Error de conexión con el servicio de búsqueda" });
    }
});

// RUTA: Top 20 juegos más vistos en Twitch (con filtro)
app.get('/api/populares', async (req, res) => {
    try {
        const tokenRes = await axios.post(
            `https://id.twitch.tv/oauth2/token?client_id=${process.env.TWITCH_CLIENT_ID}&client_secret=${process.env.TWITCH_CLIENT_SECRET}&grant_type=client_credentials`
        );
        const accessToken = tokenRes.data.access_token;

        const gamesRes = await axios.get('https://api.twitch.tv/helix/games/top?first=100', {
            headers: {
                'Client-ID': process.env.TWITCH_CLIENT_ID,
                'Authorization': `Bearer ${accessToken}`
            }
        });

        const soloJuegos = gamesRes.data.data
            .filter(g => esVideojuego(g.name))
            .slice(0, 20);

        res.json(soloJuegos);
    } catch (e) {
        console.error("Error obteniendo populares de Twitch:", e.message);
        res.status(500).json({ error: "Error obteniendo juegos populares" });
    }
});

// RUTA: Guardar en la tabla 'juegos'
app.post('/api/favoritos', async (req, res) => {
    const { titulo, igdb_id, cover_url, usuario_id } = req.body;
    let connection;

    try {
        connection = await mysql.createConnection(dbConfig);
        const sql = `
            INSERT INTO juegos (igdb_id, titulo, cover_url, usuario_id)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                titulo = VALUES(titulo),
                cover_url = VALUES(cover_url)
        `;
        const [result] = await connection.execute(sql, [
            igdb_id, titulo, cover_url, usuario_id
        ]);

        res.json({ mensaje: "Juego añadido a tu biblioteca", id: result.insertId });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al guardar en MySQL" });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Obtener biblioteca de un usuario
app.get('/api/favoritos/:usuario_id', async (req, res) => {
    const { usuario_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM juegos WHERE usuario_id = ? ORDER BY fecha DESC',
            [usuario_id]
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: "Error al leer biblioteca" });
    } finally {
        if (connection) await connection.end();
    }
});

// ===== RUTAS PARA RESEÑAS =====

// RUTA: Guardar/Actualizar reseña
app.post('/api/resenas', async (req, res) => {
    const { usuario_id, juego_id, puntuacion, resena } = req.body;
    let connection;

    try {
        if (!usuario_id || !juego_id || !puntuacion) {
            return res.status(400).json({ error: "Faltan datos requeridos" });
        }

        if (puntuacion < 1 || puntuacion > 5) {
            return res.status(400).json({ error: "La puntuación debe estar entre 1 y 5" });
        }

        // Si se envía texto de reseña, validar longitud mínima
        if (resena && resena.trim().length > 0 && resena.trim().length < 30) {
            return res.status(400).json({ error: "La reseña debe tener al menos 30 caracteres" });
        }

        connection = await mysql.createConnection(dbConfig);

        const sql = `
            INSERT INTO reseñas (usuario_id, juego_id, puntuacion, resena)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                puntuacion = VALUES(puntuacion),
                resena = VALUES(resena),
                fecha_actualizada = CURRENT_TIMESTAMP
        `;

        const [result] = await connection.execute(sql, [
            usuario_id, juego_id, puntuacion, resena
        ]);

        res.json({
            mensaje: "Reseña guardada correctamente",
            id: result.insertId,
            updated: result.affectedRows > 1
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al guardar la reseña" });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Obtener reseñas de un usuario
app.get('/api/resenas/usuario/:usuario_id', async (req, res) => {
    const { usuario_id } = req.params;
    let connection;

    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT
                r.id,
                r.puntuacion,
                r.resena,
                r.fecha_creada,
                r.fecha_actualizada,
                j.id as juego_id,
                j.titulo,
                j.cover_url,
                j.igdb_id
            FROM reseñas r
            JOIN juegos j ON r.juego_id = j.id
            WHERE r.usuario_id = ?
            ORDER BY r.fecha_creada DESC`,
            [usuario_id]
        );
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener reseñas" });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Obtener reseña de un juego específico de un usuario
app.get('/api/resenas/:usuario_id/:juego_id', async (req, res) => {
    const { usuario_id, juego_id } = req.params;
    let connection;

    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM reseñas WHERE usuario_id = ? AND juego_id = ?',
            [usuario_id, juego_id]
        );

        if (rows.length === 0) {
            return res.json({ existe: false });
        }

        res.json({ existe: true, ...rows[0] });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener reseña" });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Editar reseña (puntuación, texto y/o fecha)
app.put('/api/resenas/:usuario_id/:juego_id', async (req, res) => {
    const { usuario_id, juego_id } = req.params;
    const { puntuacion, resena, fecha } = req.body;
    let connection;

    try {
        if (!puntuacion || puntuacion < 0.5 || puntuacion > 5) {
            return res.status(400).json({ error: "Puntuación inválida" });
        }
        if (resena && resena.trim().length > 0 && resena.trim().length < 30) {
            return res.status(400).json({ error: "La reseña debe tener al menos 30 caracteres" });
        }

        connection = await mysql.createConnection(dbConfig);

        let sql, params;
        if (fecha) {
            sql = `UPDATE reseñas SET puntuacion = ?, resena = ?, fecha_creada = ?, fecha_actualizada = CURRENT_TIMESTAMP WHERE usuario_id = ? AND juego_id = ?`;
            params = [puntuacion, resena || '', fecha, usuario_id, juego_id];
        } else {
            sql = `UPDATE reseñas SET puntuacion = ?, resena = ?, fecha_actualizada = CURRENT_TIMESTAMP WHERE usuario_id = ? AND juego_id = ?`;
            params = [puntuacion, resena || '', usuario_id, juego_id];
        }

        const [result] = await connection.execute(sql, params);
        if (result.affectedRows === 0) return res.status(404).json({ error: "Reseña no encontrada" });
        res.json({ mensaje: "Reseña actualizada" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al actualizar reseña" });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Eliminar reseña
app.delete('/api/resenas/:usuario_id/:juego_id', async (req, res) => {
    const { usuario_id, juego_id } = req.params;
    let connection;

    try {
        connection = await mysql.createConnection(dbConfig);
        const [result] = await connection.execute(
            'DELETE FROM reseñas WHERE usuario_id = ? AND juego_id = ?',
            [usuario_id, juego_id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "Reseña no encontrada" });
        }

        res.json({ mensaje: "Reseña eliminada" });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al eliminar reseña" });
    } finally {
        if (connection) await connection.end();
    }
});

// ===== RUTAS PARA FAVORITOS DESTACADOS =====

// Crea la tabla si no existe al arrancar
(async () => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS favoritos_destacados (
                id INT AUTO_INCREMENT PRIMARY KEY,
                usuario_id INT NOT NULL,
                igdb_id VARCHAR(100) NOT NULL,
                titulo VARCHAR(255) NOT NULL,
                cover_url TEXT,
                orden INT DEFAULT 0,
                UNIQUE KEY unique_fav (usuario_id, igdb_id)
            )
        `);
    } catch (e) {
        console.error('Error creando tabla favoritos_destacados:', e.message);
    } finally {
        if (connection) await connection.end();
    }
})();

// RUTA: Obtener los 4 favoritos destacados de un usuario
app.get('/api/usuario/:id/favoritos-destacados', async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT igdb_id, titulo, cover_url, orden FROM favoritos_destacados WHERE usuario_id = ? ORDER BY orden ASC LIMIT 4',
            [id]
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener favoritos destacados' });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Guardar/reemplazar los 4 favoritos destacados de un usuario
app.put('/api/usuario/:id/favoritos-destacados', async (req, res) => {
    const { id } = req.params;
    const { favoritos } = req.body; // array de {igdb_id, titulo, cover_url}
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.beginTransaction();
        await connection.execute('DELETE FROM favoritos_destacados WHERE usuario_id = ?', [id]);
        for (let i = 0; i < Math.min((favoritos || []).length, 4); i++) {
            const { igdb_id, titulo, cover_url } = favoritos[i];
            await connection.execute(
                'INSERT INTO favoritos_destacados (usuario_id, igdb_id, titulo, cover_url, orden) VALUES (?, ?, ?, ?, ?)',
                [id, igdb_id, titulo, cover_url || '', i]
            );
        }
        await connection.commit();
        res.json({ mensaje: 'Favoritos actualizados' });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error(error);
        res.status(500).json({ error: 'Error al actualizar favoritos' });
    } finally {
        if (connection) await connection.end();
    }
});

// ===== RUTAS PARA PERFIL DE USUARIO =====

// RUTA: Obtener información del usuario
// Usamos alias para que el frontend reciba `username` y `foto_perfil`
// aunque las columnas reales sean `nombre_usuario` y `avatar`.
app.get('/api/usuario/:id', async (req, res) => {
    const { id } = req.params;
    let connection;

    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT
                id,
                nombre_usuario AS username,
                email,
                avatar AS foto_perfil
             FROM usuarios
             WHERE id = ?`,
            [id]
        );

        if (rows.length === 0) {
            return res.status(404).json({ error: "Usuario no encontrado" });
        }

        res.json(rows[0]);
    } catch (error) {
        console.error("Error en GET /api/usuario/:id ->", error);
        res.status(500).json({ error: "Error al obtener usuario" });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Actualizar perfil del usuario (nombre y/o foto)
app.put('/api/usuario/:id', async (req, res) => {
    const { id } = req.params;
    const { username, foto_perfil } = req.body;
    let connection;

    try {
        if (!username || username.trim() === '') {
            return res.status(400).json({ error: "El nombre de usuario no puede estar vacío" });
        }

        connection = await mysql.createConnection(dbConfig);

        // Construimos la query de forma dinámica:
        // - Siempre actualizamos `nombre_usuario`.
        // - Solo actualizamos `avatar` si llega una foto válida (evita borrarla con cadena vacía).
        let sql;
        let params;

        const fotoValida =
            foto_perfil !== undefined &&
            foto_perfil !== null &&
            String(foto_perfil).trim() !== '';

        if (fotoValida) {
            sql = 'UPDATE usuarios SET nombre_usuario = ?, avatar = ? WHERE id = ?';
            params = [username.trim(), foto_perfil, id];
        } else {
            sql = 'UPDATE usuarios SET nombre_usuario = ? WHERE id = ?';
            params = [username.trim(), id];
        }

        const [result] = await connection.execute(sql, params);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "Usuario no encontrado" });
        }

        // Devolvemos los datos actualizados para que el front los pueda guardar
        const [rows] = await connection.execute(
            `SELECT
                id,
                nombre_usuario AS username,
                email,
                avatar AS foto_perfil
             FROM usuarios
             WHERE id = ?`,
            [id]
        );

        res.json({
            mensaje: "Perfil actualizado correctamente",
            usuario: rows[0]
        });
    } catch (error) {
        console.error("Error en PUT /api/usuario/:id ->", error);
        res.status(500).json({ error: "Error al actualizar perfil", detalle: error.message });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Obtener media de puntuación de un usuario
app.get('/api/usuario/:id/estadisticas', async (req, res) => {
    const { id } = req.params;
    let connection;

    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT AVG(puntuacion) as promedio, COUNT(*) as total_resenas FROM reseñas WHERE usuario_id = ?',
            [id]
        );

        res.json({
            promedio: rows[0]?.promedio ? parseFloat(rows[0].promedio).toFixed(1) : 0,
            totalResenas: rows[0]?.total_resenas || 0
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al obtener estadísticas" });
    } finally {
        if (connection) await connection.end();
    }
});

// ===== INICIALIZACIÓN DE TABLAS NUEVAS =====
(async () => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        // Permitir medias estrellas
        try {
            await connection.execute(`ALTER TABLE reseñas MODIFY puntuacion DECIMAL(3,1) NOT NULL`);
        } catch (e) { /* ya es DECIMAL o no hace falta */ }

        await connection.execute(`
            CREATE TABLE IF NOT EXISTS pendientes (
                id INT AUTO_INCREMENT PRIMARY KEY,
                usuario_id INT NOT NULL,
                igdb_id VARCHAR(100) NOT NULL,
                titulo VARCHAR(255) NOT NULL,
                cover_url TEXT,
                fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY unique_pendiente (usuario_id, igdb_id)
            )
        `);
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS listas (
                id INT AUTO_INCREMENT PRIMARY KEY,
                usuario_id INT NOT NULL,
                nombre VARCHAR(255) NOT NULL,
                descripcion TEXT,
                fecha DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        await connection.execute(`
            CREATE TABLE IF NOT EXISTS lista_juegos (
                id INT AUTO_INCREMENT PRIMARY KEY,
                lista_id INT NOT NULL,
                igdb_id VARCHAR(100) NOT NULL,
                titulo VARCHAR(255) NOT NULL,
                cover_url TEXT,
                UNIQUE KEY unique_lista_juego (lista_id, igdb_id)
            )
        `);
    } catch (e) {
        console.error('Error en init tablas:', e.message);
    } finally {
        if (connection) await connection.end();
    }
})();

// ===== PENDIENTES (WATCHLIST) =====

app.get('/api/pendientes/:usuario_id', async (req, res) => {
    const { usuario_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM pendientes WHERE usuario_id = ? ORDER BY fecha DESC',
            [usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener pendientes' });
    } finally {
        if (connection) await connection.end();
    }
});

app.post('/api/pendientes', async (req, res) => {
    const { usuario_id, igdb_id, titulo, cover_url } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'INSERT IGNORE INTO pendientes (usuario_id, igdb_id, titulo, cover_url) VALUES (?, ?, ?, ?)',
            [usuario_id, igdb_id, titulo, cover_url || '']
        );
        res.json({ mensaje: 'Añadido a pendientes' });
    } catch (e) {
        res.status(500).json({ error: 'Error al añadir pendiente' });
    } finally {
        if (connection) await connection.end();
    }
});

app.delete('/api/pendientes/:usuario_id/:igdb_id', async (req, res) => {
    const { usuario_id, igdb_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'DELETE FROM pendientes WHERE usuario_id = ? AND igdb_id = ?',
            [usuario_id, igdb_id]
        );
        res.json({ mensaje: 'Eliminado de pendientes' });
    } catch (e) {
        res.status(500).json({ error: 'Error al eliminar pendiente' });
    } finally {
        if (connection) await connection.end();
    }
});

// ===== LISTAS =====

// IMPORTANTE: /api/listas/usuario/:id ANTES de /api/listas/:lista_id para evitar conflictos
app.get('/api/listas/usuario/:usuario_id', async (req, res) => {
    const { usuario_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT l.*, COUNT(lj.id) as juegos_count
             FROM listas l
             LEFT JOIN lista_juegos lj ON l.id = lj.lista_id
             WHERE l.usuario_id = ?
             GROUP BY l.id
             ORDER BY l.fecha DESC`,
            [usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener listas' });
    } finally {
        if (connection) await connection.end();
    }
});

// Qué listas del usuario contienen un juego concreto
app.get('/api/listas/usuario/:usuario_id/contiene/:igdb_id', async (req, res) => {
    const { usuario_id, igdb_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT lj.lista_id FROM lista_juegos lj
             JOIN listas l ON l.id = lj.lista_id
             WHERE l.usuario_id = ? AND lj.igdb_id = ?`,
            [usuario_id, igdb_id]
        );
        res.json(rows.map(r => String(r.lista_id)));
    } catch (e) {
        res.status(500).json({ error: 'Error al verificar listas' });
    } finally {
        if (connection) await connection.end();
    }
});

app.post('/api/listas', async (req, res) => {
    const { usuario_id, nombre, descripcion } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [result] = await connection.execute(
            'INSERT INTO listas (usuario_id, nombre, descripcion) VALUES (?, ?, ?)',
            [usuario_id, nombre, descripcion || '']
        );
        res.json({ mensaje: 'Lista creada', id: result.insertId });
    } catch (e) {
        res.status(500).json({ error: 'Error al crear lista' });
    } finally {
        if (connection) await connection.end();
    }
});

app.put('/api/listas/:lista_id', async (req, res) => {
    const { lista_id } = req.params;
    const { nombre, descripcion } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'UPDATE listas SET nombre = ?, descripcion = ? WHERE id = ?',
            [nombre, descripcion || '', lista_id]
        );
        res.json({ mensaje: 'Lista actualizada' });
    } catch (e) {
        res.status(500).json({ error: 'Error al actualizar lista' });
    } finally {
        if (connection) await connection.end();
    }
});

app.delete('/api/listas/:lista_id', async (req, res) => {
    const { lista_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute('DELETE FROM lista_juegos WHERE lista_id = ?', [lista_id]);
        await connection.execute('DELETE FROM listas WHERE id = ?', [lista_id]);
        res.json({ mensaje: 'Lista eliminada' });
    } catch (e) {
        res.status(500).json({ error: 'Error al eliminar lista' });
    } finally {
        if (connection) await connection.end();
    }
});

app.get('/api/listas/:lista_id/juegos', async (req, res) => {
    const { lista_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM lista_juegos WHERE lista_id = ?',
            [lista_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener juegos de la lista' });
    } finally {
        if (connection) await connection.end();
    }
});

app.post('/api/listas/:lista_id/juegos', async (req, res) => {
    const { lista_id } = req.params;
    const { igdb_id, titulo, cover_url } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'INSERT IGNORE INTO lista_juegos (lista_id, igdb_id, titulo, cover_url) VALUES (?, ?, ?, ?)',
            [lista_id, igdb_id, titulo, cover_url || '']
        );
        res.json({ mensaje: 'Juego añadido a la lista' });
    } catch (e) {
        res.status(500).json({ error: 'Error al añadir juego a la lista' });
    } finally {
        if (connection) await connection.end();
    }
});

app.delete('/api/listas/:lista_id/juegos/:igdb_id', async (req, res) => {
    const { lista_id, igdb_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'DELETE FROM lista_juegos WHERE lista_id = ? AND igdb_id = ?',
            [lista_id, igdb_id]
        );
        res.json({ mensaje: 'Juego eliminado de la lista' });
    } catch (e) {
        res.status(500).json({ error: 'Error al eliminar juego de la lista' });
    } finally {
        if (connection) await connection.end();
    }
});

app.listen(4000, () => console.log("🎮 Node Server en puerto 4000"));