// Rutas de la lista de pendientes (watchlist).
// Almacena juegos que el usuario quiere jugar. Se eliminan automáticamente al reseñar el juego.
const express = require('express');
const { withDb } = require('./db');
const router = express.Router();

// Normaliza URLs de portada que llegan sin protocolo (//images.igdb.com → https://...)
const normalizarPortada = (url) => {
    if (!url) return '';
    return url.startsWith('//') ? 'https:' + url : url;
};

// Crea la tabla pendientes al arrancar si no existe todavía
(async () => {
    try {
        await withDb(c => c.execute(`
            CREATE TABLE IF NOT EXISTS pendientes (
                id INT AUTO_INCREMENT PRIMARY KEY,
                usuario_id INT NOT NULL,
                igdb_id VARCHAR(100) NOT NULL,
                titulo VARCHAR(255) NOT NULL,
                cover_url TEXT,
                fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
                UNIQUE KEY unique_pendiente (usuario_id, igdb_id)
            )
        `));
    } catch (e) { console.error('Error tabla pendientes:', e.message); }
})();

// GET /api/pendientes/:usuario_id — Lista de pendientes del usuario, ordenada por fecha descendente.
router.get('/pendientes/:usuario_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            'SELECT * FROM pendientes WHERE usuario_id = ? ORDER BY fecha DESC',
            [req.params.usuario_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener pendientes' });
    }
});

// POST /api/pendientes — Añade un juego a la lista de pendientes.
// INSERT IGNORE: no falla si el juego ya estaba en pendientes.
router.post('/pendientes', async (req, res) => {
    const { usuario_id, igdb_id, titulo, cover_url } = req.body;
    try {
        await withDb(c => c.execute(
            'INSERT IGNORE INTO pendientes (usuario_id, igdb_id, titulo, cover_url) VALUES (?, ?, ?, ?)',
            [usuario_id, igdb_id, titulo, normalizarPortada(cover_url)]
        ));
        res.json({ mensaje: 'Añadido a pendientes' });
    } catch {
        res.status(500).json({ error: 'Error al añadir pendiente' });
    }
});

// DELETE /api/pendientes/:usuario_id/:igdb_id — Elimina un juego de pendientes.
// Se llama desde el frontend al reseñar un juego o al pulsar el botón de quitar pendiente.
router.delete('/pendientes/:usuario_id/:igdb_id', async (req, res) => {
    try {
        await withDb(c => c.execute(
            'DELETE FROM pendientes WHERE usuario_id = ? AND igdb_id = ?',
            [req.params.usuario_id, req.params.igdb_id]
        ));
        res.json({ mensaje: 'Eliminado de pendientes' });
    } catch {
        res.status(500).json({ error: 'Error al eliminar pendiente' });
    }
});

module.exports = router;
