const express = require('express');
const { mysql, dbConfig } = require('./db');
const router = express.Router();

// Crear tablas seguidores, notificaciones y bloqueados si no existen
(async () => {
    let c;
    try {
        c = await mysql.createConnection(dbConfig);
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
        await c.execute(`
            CREATE TABLE IF NOT EXISTS bloqueados (
                id INT AUTO_INCREMENT PRIMARY KEY,
                bloqueador_id INT NOT NULL,
                bloqueado_id INT NOT NULL,
                fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY unique_bloqueo (bloqueador_id, bloqueado_id)
            )
        `);
    } catch (e) { console.error('Error tablas social:', e.message); }
    finally { if (c) await c.end(); }
})();

// Bloquear a un usuario (elimina su seguimiento y lo impide en el futuro)
router.post('/bloquear', async (req, res) => {
    const { bloqueador_id, bloqueado_id } = req.body;
    if (!bloqueador_id || !bloqueado_id || bloqueador_id === bloqueado_id)
        return res.status(400).json({ error: 'Datos inválidos' });
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'INSERT IGNORE INTO bloqueados (bloqueador_id, bloqueado_id) VALUES (?, ?)',
            [bloqueador_id, bloqueado_id]
        );
        // Eliminar cualquier seguimiento existente entre ambos
        await connection.execute(
            'DELETE FROM seguidores WHERE (seguidor_id = ? AND seguido_id = ?) OR (seguidor_id = ? AND seguido_id = ?)',
            [bloqueado_id, bloqueador_id, bloqueador_id, bloqueado_id]
        );
        res.json({ mensaje: 'Usuario bloqueado' });
    } catch (e) {
        res.status(500).json({ error: 'Error al bloquear usuario' });
    } finally {
        if (connection) await connection.end();
    }
});

// Lista de usuarios bloqueados
router.get('/bloqueados/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT u.id, u.nombre_usuario AS username, u.avatar AS foto_perfil
             FROM bloqueados b
             JOIN usuarios u ON u.id = b.bloqueado_id
             WHERE b.bloqueador_id = ?
             ORDER BY b.fecha DESC`,
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener bloqueados' });
    } finally {
        if (connection) await connection.end();
    }
});

// Desbloquear a un usuario
router.delete('/bloquear/:bloqueador_id/:bloqueado_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'DELETE FROM bloqueados WHERE bloqueador_id = ? AND bloqueado_id = ?',
            [req.params.bloqueador_id, req.params.bloqueado_id]
        );
        res.json({ mensaje: 'Usuario desbloqueado' });
    } catch (e) {
        res.status(500).json({ error: 'Error al desbloquear' });
    } finally {
        if (connection) await connection.end();
    }
});

// Seguir a un usuario
router.post('/seguir', async (req, res) => {
    const { seguidor_id, seguido_id } = req.body;
    if (!seguidor_id || !seguido_id || seguidor_id === seguido_id)
        return res.status(400).json({ error: 'Datos inválidos' });
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        // Comprobar si el objetivo ha bloqueado al seguidor
        const [[bloq]] = await connection.execute(
            'SELECT id FROM bloqueados WHERE bloqueador_id = ? AND bloqueado_id = ?',
            [seguido_id, seguidor_id]
        );
        if (bloq) return res.status(403).json({ error: 'No puedes seguir a este usuario' });

        const [result] = await connection.execute(
            'INSERT IGNORE INTO seguidores (seguidor_id, seguido_id) VALUES (?, ?)',
            [seguidor_id, seguido_id]
        );
        res.json({ mensaje: 'Siguiendo' });

        if (result.affectedRows > 0) {
            (async () => {
                let nc;
                try {
                    nc = await mysql.createConnection(dbConfig);
                    const [[seguidorN]] = await nc.execute(
                        'SELECT nombre_usuario, avatar FROM usuarios WHERE id = ?', [seguidor_id]
                    );
                    if (!seguidorN) return;
                    const datos = JSON.stringify({
                        seguidor_id: Number(seguidor_id),
                        seguidor_username: seguidorN.nombre_usuario,
                        seguidor_avatar: seguidorN.avatar || null
                    });
                    await nc.execute(
                        'INSERT INTO notificaciones (usuario_id, tipo, datos) VALUES (?, ?, ?)',
                        [seguido_id, 'nuevo_seguidor', datos]
                    );
                } catch (e) { console.error('Notif seguir:', e.message); }
                finally { if (nc) await nc.end(); }
            })();
        }
    } catch (e) {
        res.status(500).json({ error: 'Error al seguir usuario' });
    } finally {
        if (connection) await connection.end();
    }
});

// Dejar de seguir
router.delete('/seguir/:seguidor_id/:seguido_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'DELETE FROM seguidores WHERE seguidor_id = ? AND seguido_id = ?',
            [req.params.seguidor_id, req.params.seguido_id]
        );
        res.json({ mensaje: 'Dejado de seguir' });
    } catch (e) {
        res.status(500).json({ error: 'Error al dejar de seguir' });
    } finally {
        if (connection) await connection.end();
    }
});

// Comprobar si sigues a alguien
router.get('/seguir/:seguidor_id/:seguido_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [[row]] = await connection.execute(
            'SELECT id FROM seguidores WHERE seguidor_id = ? AND seguido_id = ?',
            [req.params.seguidor_id, req.params.seguido_id]
        );
        res.json({ siguiendo: !!row });
    } catch (e) {
        res.status(500).json({ error: 'Error al comprobar seguimiento' });
    } finally {
        if (connection) await connection.end();
    }
});

// Seguidores de un usuario
router.get('/seguidores/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT u.id, u.nombre_usuario AS username, u.avatar AS foto_perfil
             FROM seguidores s
             JOIN usuarios u ON u.id = s.seguidor_id
             WHERE s.seguido_id = ?
             ORDER BY s.fecha DESC`,
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener seguidores' });
    } finally {
        if (connection) await connection.end();
    }
});

// Usuarios que sigue un usuario
router.get('/seguidos/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT u.id, u.nombre_usuario AS username, u.avatar AS foto_perfil
             FROM seguidores s
             JOIN usuarios u ON u.id = s.seguido_id
             WHERE s.seguidor_id = ?
             ORDER BY s.fecha DESC`,
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener seguidos' });
    } finally {
        if (connection) await connection.end();
    }
});

// Número de notificaciones no leídas
router.get('/notificaciones/count/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [[row]] = await connection.execute(
            'SELECT COUNT(*) as total FROM notificaciones WHERE usuario_id = ? AND leida = 0',
            [req.params.usuario_id]
        );
        res.json({ count: row?.total || 0 });
    } catch (e) {
        res.status(500).json({ error: 'Error al contar notificaciones' });
    } finally {
        if (connection) await connection.end();
    }
});

// Listar notificaciones
router.get('/notificaciones/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT id, tipo, datos, leida, fecha
             FROM notificaciones
             WHERE usuario_id = ?
             ORDER BY fecha DESC LIMIT 30`,
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener notificaciones' });
    } finally {
        if (connection) await connection.end();
    }
});

// Marcar todas las notificaciones como leídas
router.put('/notificaciones/leidas/todas/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'UPDATE notificaciones SET leida = 1 WHERE usuario_id = ?',
            [req.params.usuario_id]
        );
        res.json({ mensaje: 'Notificaciones marcadas como leídas' });
    } catch (e) {
        res.status(500).json({ error: 'Error al marcar notificaciones' });
    } finally {
        if (connection) await connection.end();
    }
});

// Borrar una notificación
router.delete('/notificaciones/:id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute('DELETE FROM notificaciones WHERE id = ?', [req.params.id]);
        res.json({ mensaje: 'Notificación eliminada' });
    } catch (e) {
        res.status(500).json({ error: 'Error al eliminar notificación' });
    } finally {
        if (connection) await connection.end();
    }
});

// Borrar todas las notificaciones de un usuario
router.delete('/notificaciones/todas/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute('DELETE FROM notificaciones WHERE usuario_id = ?', [req.params.usuario_id]);
        res.json({ mensaje: 'Notificaciones eliminadas' });
    } catch (e) {
        res.status(500).json({ error: 'Error al eliminar notificaciones' });
    } finally {
        if (connection) await connection.end();
    }
});

// Últimas 4 reseñas de usuarios a los que sigue el usuario
router.get('/siguiendo/:usuario_id/resenas', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT r.puntuacion, r.resena, r.fecha_creada,
                    u.id AS usuario_id, u.nombre_usuario AS username, u.avatar AS foto_perfil,
                    j.titulo, j.cover_url, j.igdb_id
             FROM resenas r
             JOIN juegos j ON r.juego_id = j.id
             JOIN usuarios u ON r.usuario_id = u.id
             JOIN seguidores s ON s.seguido_id = u.id
             WHERE s.seguidor_id = ?
             ORDER BY r.fecha_creada DESC
             LIMIT 15`,
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener feed' });
    } finally {
        if (connection) await connection.end();
    }
});

module.exports = router;
