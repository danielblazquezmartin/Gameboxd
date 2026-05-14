// Rutas de gestión de usuarios.
// Cubre búsqueda de usuarios, obtención de perfil, actualización y estadísticas.
const express = require('express');
const { withDb } = require('./db');
const router = express.Router();

// GET /api/usuarios/buscar?q=texto — Búsqueda parcial de usuarios por nombre (para el buscador de amigos).
// Devuelve hasta 20 resultados con id, username y foto_perfil.
router.get('/usuarios/buscar', async (req, res) => {
    const q = (req.query.q || '').trim();
    if (!q) return res.json([]);
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT id, nombre_usuario AS username, avatar AS foto_perfil
             FROM usuarios WHERE nombre_usuario LIKE ? LIMIT 20`,
            [`%${q}%`]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al buscar usuarios' });
    }
});

// GET /api/usuario/:id — Datos completos de un usuario (usado para precargar el perfil propio).
router.get('/usuario/:id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT id, nombre_usuario AS username, email, avatar AS foto_perfil
             FROM usuarios WHERE id = ?`,
            [req.params.id]
        ));
        if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
        res.json(rows[0]);
    } catch {
        res.status(500).json({ error: 'Error al obtener usuario' });
    }
});

// PUT /api/usuario/:id — Actualiza nombre de usuario y/o foto de perfil (base64 o URL).
// Solo actualiza el avatar si se recibe un valor no vacío; así se puede cambiar solo el nombre.
router.put('/usuario/:id', async (req, res) => {
    const { username, foto_perfil } = req.body;
    if (!username || username.trim() === '')
        return res.status(400).json({ error: 'El nombre de usuario no puede estar vacío' });
    try {
        const fotoValida = foto_perfil != null && String(foto_perfil).trim() !== '';
        const sql = fotoValida
            ? 'UPDATE usuarios SET nombre_usuario = ?, avatar = ? WHERE id = ?'
            : 'UPDATE usuarios SET nombre_usuario = ? WHERE id = ?';
        const params = fotoValida
            ? [username.trim(), foto_perfil, req.params.id]
            : [username.trim(), req.params.id];

        const [result] = await withDb(c => c.execute(sql, params));
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Usuario no encontrado' });

        // Devuelve el usuario actualizado para que el cliente actualice localStorage
        const [rows] = await withDb(c => c.execute(
            `SELECT id, nombre_usuario AS username, email, avatar AS foto_perfil FROM usuarios WHERE id = ?`,
            [req.params.id]
        ));
        res.json({ mensaje: 'Perfil actualizado correctamente', usuario: rows[0] });
    } catch (error) {
        // ER_DUP_ENTRY ocurre si el nombre de usuario ya lo usa otro
        if (error.code === 'ER_DUP_ENTRY') {
            if (error.message.includes('nombre_usuario') || error.message.includes('username'))
                return res.status(409).json({ error: 'Ese nombre de usuario ya está en uso' });
            if (error.message.includes('email'))
                return res.status(409).json({ error: 'Ese email ya está registrado' });
            return res.status(409).json({ error: 'Los datos ya están en uso por otro usuario' });
        }
        res.status(500).json({ error: 'Error al actualizar perfil' });
    }
});

// GET /api/usuario/:id/estadisticas — Número de seguidores y puntuación media del usuario.
// Usado en la cabecera del perfil propio.
router.get('/usuario/:id/estadisticas', async (req, res) => {
    try {
        const [[segRow]] = await withDb(c => c.execute(
            'SELECT COUNT(*) as seguidores FROM seguidores WHERE seguido_id = ?',
            [req.params.id]
        ));
        const [[statsRow]] = await withDb(c => c.execute(
            'SELECT AVG(puntuacion) as promedio FROM resenas WHERE usuario_id = ?',
            [req.params.id]
        ));
        res.json({
            seguidores: segRow?.seguidores || 0,
            promedio: statsRow?.promedio ? parseFloat(statsRow.promedio).toFixed(1) : null
        });
    } catch {
        res.status(500).json({ error: 'Error al obtener estadísticas' });
    }
});

// GET /api/usuario/:id/publico — Perfil público de un usuario con estadísticas y sus 5 reseñas más recientes.
// Usado en la página /usuario/:id. Incluye promedio, total de reseñas, seguidores y actividad reciente.
router.get('/usuario/:id/publico', async (req, res) => {
    try {
        const [[usuario]] = await withDb(c => c.execute(
            `SELECT id, nombre_usuario AS username, avatar AS foto_perfil FROM usuarios WHERE id = ?`,
            [req.params.id]
        ));
        if (!usuario) return res.status(404).json({ error: 'Usuario no encontrado' });

        const [[stats]] = await withDb(c => c.execute(
            `SELECT AVG(puntuacion) as promedio, COUNT(*) as total_resenas FROM resenas WHERE usuario_id = ?`,
            [req.params.id]
        ));
        const [[segRow]] = await withDb(c => c.execute(
            `SELECT COUNT(*) as total FROM seguidores WHERE seguido_id = ?`,
            [req.params.id]
        ));
        const [resenas] = await withDb(c => c.execute(
            `SELECT r.puntuacion, r.resena, r.fecha_creada, j.titulo, j.cover_url, j.igdb_id
             FROM resenas r
             JOIN juegos j ON r.juego_id = j.id
             WHERE r.usuario_id = ?
             ORDER BY r.fecha_actualizada DESC LIMIT 5`,
            [req.params.id]
        ));
        res.json({
            ...usuario,
            promedio: stats?.promedio ? parseFloat(stats.promedio).toFixed(1) : 0,
            totalResenas: stats?.total_resenas || 0,
            seguidores: segRow?.total || 0,
            resenas_recientes: resenas
        });
    } catch {
        res.status(500).json({ error: 'Error al obtener perfil público' });
    }
});

module.exports = router;
