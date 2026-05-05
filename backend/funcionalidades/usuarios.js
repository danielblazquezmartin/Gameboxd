const express = require('express');
const { mysql, dbConfig } = require('./db');
const router = express.Router();

// Buscar usuarios por nombre
router.get('/usuarios/buscar', async (req, res) => {
    const q = (req.query.q || '').trim();
    if (!q) return res.json([]);
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT id, nombre_usuario AS username, avatar AS foto_perfil
             FROM usuarios WHERE nombre_usuario LIKE ? LIMIT 20`,
            [`%${q}%`]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al buscar usuarios' });
    } finally {
        if (connection) await connection.end();
    }
});

// Obtener perfil de usuario
router.get('/usuario/:id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT id, nombre_usuario AS username, email, avatar AS foto_perfil
             FROM usuarios WHERE id = ?`,
            [req.params.id]
        );
        if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener usuario' });
    } finally {
        if (connection) await connection.end();
    }
});

// Actualizar perfil
router.put('/usuario/:id', async (req, res) => {
    const { username, foto_perfil } = req.body;
    let connection;
    try {
        if (!username || username.trim() === '')
            return res.status(400).json({ error: 'El nombre de usuario no puede estar vacío' });

        connection = await mysql.createConnection(dbConfig);
        const fotoValida = foto_perfil !== undefined && foto_perfil !== null && String(foto_perfil).trim() !== '';
        const sql = fotoValida
            ? 'UPDATE usuarios SET nombre_usuario = ?, avatar = ? WHERE id = ?'
            : 'UPDATE usuarios SET nombre_usuario = ? WHERE id = ?';
        const params = fotoValida
            ? [username.trim(), foto_perfil, req.params.id]
            : [username.trim(), req.params.id];

        const [result] = await connection.execute(sql, params);
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Usuario no encontrado' });

        const [rows] = await connection.execute(
            `SELECT id, nombre_usuario AS username, email, avatar AS foto_perfil FROM usuarios WHERE id = ?`,
            [req.params.id]
        );
        res.json({ mensaje: 'Perfil actualizado correctamente', usuario: rows[0] });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            if (error.message.includes('nombre_usuario') || error.message.includes('username'))
                return res.status(409).json({ error: 'Ese nombre de usuario ya está en uso' });
            if (error.message.includes('email'))
                return res.status(409).json({ error: 'Ese email ya está registrado' });
            return res.status(409).json({ error: 'Los datos ya están en uso por otro usuario' });
        }
        res.status(500).json({ error: 'Error al actualizar perfil' });
    } finally {
        if (connection) await connection.end();
    }
});

// Estadísticas de un usuario
router.get('/usuario/:id/estadisticas', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [[stats]] = await connection.execute(
            'SELECT AVG(puntuacion) as promedio, COUNT(*) as total_resenas FROM resenas WHERE usuario_id = ?',
            [req.params.id]
        );
        const [[segRow]] = await connection.execute(
            'SELECT COUNT(*) as total FROM seguidores WHERE seguido_id = ?',
            [req.params.id]
        );
        res.json({
            promedio: stats?.promedio ? parseFloat(stats.promedio).toFixed(1) : 0,
            totalResenas: stats?.total_resenas || 0,
            seguidores: segRow?.total || 0
        });
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener estadísticas' });
    } finally {
        if (connection) await connection.end();
    }
});

// Perfil público (para mini-perfil social)
router.get('/usuario/:id/publico', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [[usuario]] = await connection.execute(
            `SELECT id, nombre_usuario AS username, avatar AS foto_perfil FROM usuarios WHERE id = ?`,
            [req.params.id]
        );
        if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

        const [[stats]] = await connection.execute(
            `SELECT AVG(puntuacion) as promedio, COUNT(*) as total_resenas FROM resenas WHERE usuario_id = ?`,
            [req.params.id]
        );
        const [[segRow]] = await connection.execute(
            `SELECT COUNT(*) as total FROM seguidores WHERE seguido_id = ?`,
            [req.params.id]
        );
        const [resenas] = await connection.execute(
            `SELECT r.puntuacion, r.resena, r.fecha_creada, j.titulo, j.cover_url, j.igdb_id
             FROM resenas r
             JOIN juegos j ON r.juego_id = j.id
             WHERE r.usuario_id = ?
             ORDER BY r.fecha_creada DESC LIMIT 5`,
            [req.params.id]
        );
        res.json({
            ...usuario,
            promedio: stats?.promedio ? parseFloat(stats.promedio).toFixed(1) : 0,
            totalResenas: stats?.total_resenas || 0,
            seguidores: segRow?.total || 0,
            resenas_recientes: resenas
        });
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener perfil público' });
    } finally {
        if (connection) await connection.end();
    }
});

module.exports = router;
