// Rutas de reseñas y valoraciones.
// Una reseña es única por (usuario_id, juego_id). La puntuación va de 0.5 a 5 en pasos de 0.5.
// Si el usuario reseña un juego que ya tenía reseñado, se actualiza (INSERT ... ON DUPLICATE KEY UPDATE).
const express = require('express');
const { withDb } = require('./db');
const router = express.Router();

// Migración: asegura que la columna puntuacion sea DECIMAL(3,1) para admitir medias estrellas (1.5, 2.5, etc.)
(async () => {
    try {
        await withDb(c => c.execute(`ALTER TABLE resenas MODIFY puntuacion DECIMAL(3,1) NOT NULL`));
    } catch (_) { /* columna ya es DECIMAL */ }
})();

// POST /api/resenas — Guarda o actualiza la reseña de un usuario sobre un juego.
// Usa INSERT ... ON DUPLICATE KEY UPDATE, así funciona tanto para crear como para editar.
// Tras publicar una reseña NUEVA, notifica en background a todos los seguidores del autor.
router.post('/resenas', async (req, res) => {
    const { usuario_id, juego_id, puntuacion, resena, fecha } = req.body;
    if (!usuario_id || !juego_id || !puntuacion)
        return res.status(400).json({ error: 'Faltan datos requeridos' });
    if (puntuacion < 0.5 || puntuacion > 5)
        return res.status(400).json({ error: 'La puntuación debe estar entre 0.5 y 5' });
    if (resena && resena.trim().length > 0 && resena.trim().length < 30)
        return res.status(400).json({ error: 'La reseña debe tener al menos 30 caracteres' });

    try {
        const fechaFinal = fecha && new Date(fecha) <= new Date() ? fecha : null;
        const [resultado] = await withDb(c => fechaFinal
            ? c.execute(
                `INSERT INTO resenas (usuario_id, juego_id, puntuacion, resena, fecha_creada)
                 VALUES (?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                     puntuacion = VALUES(puntuacion),
                     resena = VALUES(resena),
                     fecha_creada = VALUES(fecha_creada),
                     fecha_actualizada = CURRENT_TIMESTAMP`,
                [usuario_id, juego_id, puntuacion, resena, fechaFinal]
            )
            : c.execute(
                `INSERT INTO resenas (usuario_id, juego_id, puntuacion, resena)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                     puntuacion = VALUES(puntuacion),
                     resena = VALUES(resena),
                     fecha_actualizada = CURRENT_TIMESTAMP`,
                [usuario_id, juego_id, puntuacion, resena]
            )
        );
        res.json({ mensaje: 'Reseña guardada correctamente', id: resultado.insertId, updated: resultado.affectedRows > 1 });

        // Fire-and-forget: notifica a los seguidores sin bloquear la respuesta al cliente.
        // Solo se ejecuta cuando es una reseña NUEVA (affectedRows === 1), no en actualizaciones.
        if (resultado.insertId && resultado.affectedRows === 1) {
            withDb(async (c) => {
                const [[juegoRows], [autorRows]] = await Promise.all([
                    c.execute('SELECT titulo, cover_url, igdb_id FROM juegos WHERE id = ?', [juego_id]),
                    c.execute('SELECT nombre_usuario, avatar FROM usuarios WHERE id = ?', [usuario_id]),
                ]);
                const juego = juegoRows[0];
                const autor = autorRows[0];
                if (!juego || !autor) return;
                const [seguidores] = await c.execute('SELECT seguidor_id FROM seguidores WHERE seguido_id = ?', [usuario_id]);
                if (!seguidores.length) return;
                // Insertar una notificación por cada seguidor en un solo INSERT bulk
                const datos = JSON.stringify({
                    autor_id: Number(usuario_id), autor_username: autor.nombre_usuario,
                    autor_avatar: autor.avatar || null, juego_titulo: juego.titulo,
                    juego_cover: juego.cover_url || null, igdb_id: juego.igdb_id
                });
                const valores = seguidores.map(s => [s.seguidor_id, 'nueva_resena', datos]);
                await c.execute(
                    `INSERT INTO notificaciones (usuario_id, tipo, datos) VALUES ${valores.map(() => '(?,?,?)').join(',')}`,
                    valores.flat()
                );
            }).catch(e => console.error('Notif resena:', e.message));
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al guardar la reseña' });
    }
});

// GET /api/resenas/usuario/:usuario_id — Historial completo de reseñas del usuario con datos del juego.
// Ordenado por fecha descendente; incluye título, portada e igdb_id de cada juego.
router.get('/resenas/usuario/:usuario_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT r.id, r.puntuacion, r.resena, r.fecha_creada, r.fecha_actualizada,
                    j.id as juego_id, j.titulo, j.cover_url, j.igdb_id
             FROM resenas r
             JOIN juegos j ON r.juego_id = j.id
             WHERE r.usuario_id = ?
             ORDER BY r.fecha_actualizada DESC`,
            [req.params.usuario_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener reseñas' });
    }
});

// GET /api/resenas/:usuario_id/:juego_id — Reseña concreta de un usuario sobre un juego.
// Usado para precargar el formulario de edición en PestanaResena.
router.get('/resenas/:usuario_id/:juego_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            'SELECT * FROM resenas WHERE usuario_id = ? AND juego_id = ?',
            [req.params.usuario_id, req.params.juego_id]
        ));
        if (rows.length === 0) return res.json({ existe: false });
        res.json({ existe: true, ...rows[0] });
    } catch {
        res.status(500).json({ error: 'Error al obtener reseña' });
    }
});

// PUT /api/resenas/:usuario_id/:juego_id — Edita una reseña existente.
// Permite cambiar puntuación, texto y fecha (no puede ser futura).
router.put('/resenas/:usuario_id/:juego_id', async (req, res) => {
    const { usuario_id, juego_id } = req.params;
    const { puntuacion, resena, fecha } = req.body;
    if (!puntuacion || puntuacion < 0.5 || puntuacion > 5)
        return res.status(400).json({ error: 'Puntuación inválida' });
    if (resena && resena.trim().length > 0 && resena.trim().length < 30)
        return res.status(400).json({ error: 'La reseña debe tener al menos 30 caracteres' });
    if (fecha && new Date(fecha) > new Date())
        return res.status(400).json({ error: 'La fecha no puede ser futura' });

    try {
        // Si se pasa fecha, se actualiza también fecha_creada; si no, solo puntuación y texto
        const consulta = fecha
            ? `UPDATE resenas SET puntuacion = ?, resena = ?, fecha_creada = ?, fecha_actualizada = CURRENT_TIMESTAMP WHERE usuario_id = ? AND juego_id = ?`
            : `UPDATE resenas SET puntuacion = ?, resena = ?, fecha_actualizada = CURRENT_TIMESTAMP WHERE usuario_id = ? AND juego_id = ?`;
        const parametros = fecha
            ? [puntuacion, resena || '', fecha, usuario_id, juego_id]
            : [puntuacion, resena || '', usuario_id, juego_id];
        const [resultado] = await withDb(c => c.execute(consulta, parametros));
        if (resultado.affectedRows === 0) return res.status(404).json({ error: 'Reseña no encontrada' });
        res.json({ mensaje: 'Reseña actualizada' });
    } catch {
        res.status(500).json({ error: 'Error al actualizar reseña' });
    }
});

// DELETE /api/resenas/:usuario_id/:juego_id — Elimina la reseña de un usuario sobre un juego.
router.delete('/resenas/:usuario_id/:juego_id', async (req, res) => {
    try {
        const [resultado] = await withDb(c => c.execute(
            'DELETE FROM resenas WHERE usuario_id = ? AND juego_id = ?',
            [req.params.usuario_id, req.params.juego_id]
        ));
        if (resultado.affectedRows === 0) return res.status(404).json({ error: 'Reseña no encontrada' });
        res.json({ mensaje: 'Reseña eliminada' });
    } catch {
        res.status(500).json({ error: 'Error al eliminar reseña' });
    }
});

module.exports = router;
