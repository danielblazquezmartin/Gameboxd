const express = require('express');
const { mysql, dbConfig } = require('./db');
const router = express.Router();

// Inicializar columna de medias estrellas
(async () => {
    let c;
    try {
        c = await mysql.createConnection(dbConfig);
        await c.execute(`ALTER TABLE resenas MODIFY puntuacion DECIMAL(3,1) NOT NULL`);
    } catch (_) { /* ya es DECIMAL */ }
    finally { if (c) await c.end(); }
})();

// Guardar / actualizar reseña
router.post('/resenas', async (req, res) => {
    const { usuario_id, juego_id, puntuacion, resena } = req.body;
    let connection;
    try {
        if (!usuario_id || !juego_id || !puntuacion)
            return res.status(400).json({ error: 'Faltan datos requeridos' });
        if (puntuacion < 0.5 || puntuacion > 5)
            return res.status(400).json({ error: 'La puntuación debe estar entre 0.5 y 5' });
        if (resena && resena.trim().length > 0 && resena.trim().length < 30)
            return res.status(400).json({ error: 'La reseña debe tener al menos 30 caracteres' });

        connection = await mysql.createConnection(dbConfig);
        const [result] = await connection.execute(
            `INSERT INTO resenas (usuario_id, juego_id, puntuacion, resena)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
                 puntuacion = VALUES(puntuacion),
                 resena = VALUES(resena),
                 fecha_actualizada = CURRENT_TIMESTAMP`,
            [usuario_id, juego_id, puntuacion, resena]
        );

        res.json({ mensaje: 'Reseña guardada correctamente', id: result.insertId, updated: result.affectedRows > 1 });

        // Notificar a seguidores solo si es una reseña nueva
        if (result.insertId && result.affectedRows === 1) {
            (async () => {
                let nc;
                try {
                    nc = await mysql.createConnection(dbConfig);
                    const [[juegoN]] = await nc.execute('SELECT titulo, cover_url, igdb_id FROM juegos WHERE id = ?', [juego_id]);
                    const [[autorN]] = await nc.execute('SELECT nombre_usuario, avatar FROM usuarios WHERE id = ?', [usuario_id]);
                    if (!juegoN || !autorN) return;
                    const [followers] = await nc.execute('SELECT seguidor_id FROM seguidores WHERE seguido_id = ?', [usuario_id]);
                    const datos = JSON.stringify({
                        autor_id: Number(usuario_id), autor_username: autorN.nombre_usuario,
                        autor_avatar: autorN.avatar || null, juego_titulo: juegoN.titulo,
                        juego_cover: juegoN.cover_url || null, igdb_id: juegoN.igdb_id
                    });
                    for (const f of followers)
                        await nc.execute('INSERT INTO notificaciones (usuario_id, tipo, datos) VALUES (?, ?, ?)', [f.seguidor_id, 'nueva_resena', datos]);
                } catch (e) { console.error('Notif resena:', e.message); }
                finally { if (nc) await nc.end(); }
            })();
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al guardar la reseña' });
    } finally {
        if (connection) await connection.end();
    }
});

// Reseñas de un usuario
router.get('/resenas/usuario/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT r.id, r.puntuacion, r.resena, r.fecha_creada, r.fecha_actualizada,
                    j.id as juego_id, j.titulo, j.cover_url, j.igdb_id
             FROM resenas r
             JOIN juegos j ON r.juego_id = j.id
             WHERE r.usuario_id = ?
             ORDER BY r.fecha_creada DESC`,
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener reseñas' });
    } finally {
        if (connection) await connection.end();
    }
});

// Reseña de un juego concreto de un usuario
router.get('/resenas/:usuario_id/:juego_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM resenas WHERE usuario_id = ? AND juego_id = ?',
            [req.params.usuario_id, req.params.juego_id]
        );
        if (rows.length === 0) return res.json({ existe: false });
        res.json({ existe: true, ...rows[0] });
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener reseña' });
    } finally {
        if (connection) await connection.end();
    }
});

// Editar reseña
router.put('/resenas/:usuario_id/:juego_id', async (req, res) => {
    const { usuario_id, juego_id } = req.params;
    const { puntuacion, resena, fecha } = req.body;
    let connection;
    try {
        if (!puntuacion || puntuacion < 0.5 || puntuacion > 5)
            return res.status(400).json({ error: 'Puntuación inválida' });
        if (resena && resena.trim().length > 0 && resena.trim().length < 30)
            return res.status(400).json({ error: 'La reseña debe tener al menos 30 caracteres' });
        if (fecha && new Date(fecha) > new Date())
            return res.status(400).json({ error: 'La fecha no puede ser futura' });

        connection = await mysql.createConnection(dbConfig);
        const sql = fecha
            ? `UPDATE resenas SET puntuacion = ?, resena = ?, fecha_creada = ?, fecha_actualizada = CURRENT_TIMESTAMP WHERE usuario_id = ? AND juego_id = ?`
            : `UPDATE resenas SET puntuacion = ?, resena = ?, fecha_actualizada = CURRENT_TIMESTAMP WHERE usuario_id = ? AND juego_id = ?`;
        const params = fecha
            ? [puntuacion, resena || '', fecha, usuario_id, juego_id]
            : [puntuacion, resena || '', usuario_id, juego_id];

        const [result] = await connection.execute(sql, params);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Reseña no encontrada' });
        res.json({ mensaje: 'Reseña actualizada' });
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar reseña' });
    } finally {
        if (connection) await connection.end();
    }
});

// Eliminar reseña
router.delete('/resenas/:usuario_id/:juego_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [result] = await connection.execute(
            'DELETE FROM resenas WHERE usuario_id = ? AND juego_id = ?',
            [req.params.usuario_id, req.params.juego_id]
        );
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Reseña no encontrada' });
        res.json({ mensaje: 'Reseña eliminada' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar reseña' });
    } finally {
        if (connection) await connection.end();
    }
});

module.exports = router;
