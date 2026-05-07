const express = require('express');
const { mysql, dbConfig } = require('./db');
const router = express.Router();

const normCover = (url) => {
    if (!url) return '';
    return url.startsWith('//') ? 'https:' + url : url;
};

// Crear tabla pendientes si no existe
(async () => {
    let c;
    try {
        c = await mysql.createConnection(dbConfig);
        await c.execute(`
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
    } catch (e) { console.error('Error tabla pendientes:', e.message); }
    finally { if (c) await c.end(); }
})();

// Obtener watchlist
router.get('/pendientes/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM pendientes WHERE usuario_id = ? ORDER BY fecha DESC',
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener pendientes' });
    } finally {
        if (connection) await connection.end();
    }
});

// Añadir a watchlist
router.post('/pendientes', async (req, res) => {
    const { usuario_id, igdb_id, titulo, cover_url } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'INSERT IGNORE INTO pendientes (usuario_id, igdb_id, titulo, cover_url) VALUES (?, ?, ?, ?)',
            [usuario_id, igdb_id, titulo, normCover(cover_url)]
        );
        res.json({ mensaje: 'Añadido a pendientes' });
    } catch (e) {
        res.status(500).json({ error: 'Error al añadir pendiente' });
    } finally {
        if (connection) await connection.end();
    }
});

// Eliminar de watchlist
router.delete('/pendientes/:usuario_id/:igdb_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'DELETE FROM pendientes WHERE usuario_id = ? AND igdb_id = ?',
            [req.params.usuario_id, req.params.igdb_id]
        );
        res.json({ mensaje: 'Eliminado de pendientes' });
    } catch (e) {
        res.status(500).json({ error: 'Error al eliminar pendiente' });
    } finally {
        if (connection) await connection.end();
    }
});

module.exports = router;
