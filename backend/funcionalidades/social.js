// Rutas sociales: seguir/dejar de seguir, notificaciones y feed de actividad.
// Tablas involucradas: seguidores, notificaciones.
const express = require('express');
const { withDb } = require('./db');
const router = express.Router();

// Crea las tablas sociales al arrancar si no existen todavía
(async () => {
    try {
        await withDb(async (c) => {
            await c.execute(`
                CREATE TABLE IF NOT EXISTS seguidores (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    seguidor_id INT NOT NULL,
                    seguido_id INT NOT NULL,
                    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE KEY unique_follow (seguidor_id, seguido_id)
                )
            `);
            await c.execute(`
                CREATE TABLE IF NOT EXISTS notificaciones (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    usuario_id INT NOT NULL,
                    tipo ENUM('nuevo_seguidor','nueva_resena') NOT NULL,
                    datos JSON NOT NULL,
                    leida TINYINT(1) DEFAULT 0,
                    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
                    INDEX idx_notifu (usuario_id, leida)
                )
            `);
        });
    } catch (e) { console.error('Error tablas social:', e.message); }
})();

// POST /api/seguir — Sigue a un usuario.
// Tras seguir, notifica al seguido en background (fire-and-forget).
router.post('/seguir', async (req, res) => {
    const { seguidor_id, seguido_id } = req.body;
    if (!seguidor_id || !seguido_id || seguidor_id === seguido_id)
        return res.status(400).json({ error: 'Datos inválidos' });
    try {
        const [resultado] = await withDb(c => c.execute(
            'INSERT IGNORE INTO seguidores (seguidor_id, seguido_id) VALUES (?, ?)',
            [seguidor_id, seguido_id]
        ));
        res.json({ mensaje: 'Siguiendo' });

        // Notificación al seguido (solo si es un seguimiento nuevo, no duplicado)
        if (resultado.affectedRows > 0) {
            withDb(async (c) => {
                const [[seguidor]] = await c.execute(
                    'SELECT nombre_usuario, avatar FROM usuarios WHERE id = ?', [seguidor_id]
                );
                if (!seguidor) return;
                const datos = JSON.stringify({
                    seguidor_id: Number(seguidor_id),
                    seguidor_username: seguidor.nombre_usuario,
                    seguidor_avatar: seguidor.avatar || null
                });
                await c.execute(
                    'INSERT INTO notificaciones (usuario_id, tipo, datos) VALUES (?, ?, ?)',
                    [seguido_id, 'nuevo_seguidor', datos]
                );
            }).catch(e => console.error('Notif seguir:', e.message));
        }
    } catch {
        res.status(500).json({ error: 'Error al seguir usuario' });
    }
});

// DELETE /api/seguir/:seguidor_id/:seguido_id — Deja de seguir a un usuario.
router.delete('/seguir/:seguidor_id/:seguido_id', async (req, res) => {
    try {
        await withDb(c => c.execute(
            'DELETE FROM seguidores WHERE seguidor_id = ? AND seguido_id = ?',
            [req.params.seguidor_id, req.params.seguido_id]
        ));
        res.json({ mensaje: 'Dejado de seguir' });
    } catch {
        res.status(500).json({ error: 'Error al dejar de seguir' });
    }
});

// GET /api/seguir/:seguidor_id/:seguido_id — Comprueba si un usuario sigue a otro. Devuelve { siguiendo: bool }.
router.get('/seguir/:seguidor_id/:seguido_id', async (req, res) => {
    try {
        const [[row]] = await withDb(c => c.execute(
            'SELECT id FROM seguidores WHERE seguidor_id = ? AND seguido_id = ?',
            [req.params.seguidor_id, req.params.seguido_id]
        ));
        res.json({ siguiendo: !!row });
    } catch {
        res.status(500).json({ error: 'Error al comprobar seguimiento' });
    }
});

// GET /api/seguidores/:usuario_id — Lista de usuarios que siguen al usuario dado.
router.get('/seguidores/:usuario_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT u.id, u.nombre_usuario AS username, u.avatar AS foto_perfil
             FROM seguidores s
             JOIN usuarios u ON u.id = s.seguidor_id
             WHERE s.seguido_id = ?
             ORDER BY s.fecha DESC`,
            [req.params.usuario_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener seguidores' });
    }
});

// GET /api/seguidos/:usuario_id — Lista de usuarios a los que sigue el usuario dado.
router.get('/seguidos/:usuario_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT u.id, u.nombre_usuario AS username, u.avatar AS foto_perfil
             FROM seguidores s
             JOIN usuarios u ON u.id = s.seguido_id
             WHERE s.seguidor_id = ?
             ORDER BY s.fecha DESC`,
            [req.params.usuario_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener seguidos' });
    }
});

// GET /api/notificaciones/count/:usuario_id — Número de notificaciones no leídas.
// Usado en la navbar para mostrar el badge rojo con el contador.
router.get('/notificaciones/count/:usuario_id', async (req, res) => {
    try {
        const [[row]] = await withDb(c => c.execute(
            'SELECT COUNT(*) as total FROM notificaciones WHERE usuario_id = ? AND leida = 0',
            [req.params.usuario_id]
        ));
        res.json({ count: row?.total || 0 });
    } catch {
        res.status(500).json({ error: 'Error al contar notificaciones' });
    }
});

// GET /api/notificaciones/:usuario_id — Últimas 30 notificaciones del usuario (leídas y no leídas).
router.get('/notificaciones/:usuario_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT id, tipo, datos, leida, fecha
             FROM notificaciones
             WHERE usuario_id = ?
             ORDER BY fecha DESC LIMIT 30`,
            [req.params.usuario_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener notificaciones' });
    }
});

// PUT /api/notificaciones/leidas/todas/:usuario_id — Marca todas las notificaciones como leídas.
// Se llama al abrir la pestaña de notificaciones en el modal social.
router.put('/notificaciones/leidas/todas/:usuario_id', async (req, res) => {
    try {
        await withDb(c => c.execute(
            'UPDATE notificaciones SET leida = 1 WHERE usuario_id = ?',
            [req.params.usuario_id]
        ));
        res.json({ mensaje: 'Notificaciones marcadas como leídas' });
    } catch {
        res.status(500).json({ error: 'Error al marcar notificaciones' });
    }
});

// DELETE /api/notificaciones/todas/:usuario_id — Elimina todas las notificaciones del usuario.
router.delete('/notificaciones/todas/:usuario_id', async (req, res) => {
    try {
        await withDb(c => c.execute('DELETE FROM notificaciones WHERE usuario_id = ?', [req.params.usuario_id]));
        res.json({ mensaje: 'Notificaciones eliminadas' });
    } catch {
        res.status(500).json({ error: 'Error al eliminar notificaciones' });
    }
});

// DELETE /api/notificaciones/:id — Elimina una notificación concreta por su ID.
router.delete('/notificaciones/:id', async (req, res) => {
    try {
        await withDb(c => c.execute('DELETE FROM notificaciones WHERE id = ?', [req.params.id]));
        res.json({ mensaje: 'Notificación eliminada' });
    } catch {
        res.status(500).json({ error: 'Error al eliminar notificación' });
    }
});

// GET /api/siguiendo/:usuario_id/resenas — Feed de actividad: últimas 15 reseñas de los usuarios seguidos.
// Usado en el carrusel "Siguiendo" de la página de inicio.
router.get('/siguiendo/:usuario_id/resenas', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT r.puntuacion, r.resena, r.fecha_creada,
                    u.id AS usuario_id, u.nombre_usuario AS username, u.avatar AS foto_perfil,
                    j.titulo, j.cover_url, j.igdb_id
             FROM resenas r
             JOIN juegos j ON r.juego_id = j.id
             JOIN usuarios u ON r.usuario_id = u.id
             JOIN seguidores s ON s.seguido_id = u.id
             WHERE s.seguidor_id = ?
             ORDER BY r.fecha_actualizada DESC
             LIMIT 15`,
            [req.params.usuario_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener feed' });
    }
});

module.exports = router;
