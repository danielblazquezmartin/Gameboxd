const express = require('express');
const { mysql, dbConfig } = require('./db');
const router = express.Router();

const normCover = (url) => {
    if (!url) return '';
    return url.startsWith('//') ? 'https:' + url : url;
};

// Crear tabla favoritos_destacados si no existe
(async () => {
    let c;
    try {
        c = await mysql.createConnection(dbConfig);
        await c.execute(`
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
    } catch (e) { console.error('Error tabla favoritos_destacados:', e.message); }
    finally { if (c) await c.end(); }
})();

// Añadir juego a la biblioteca
router.post('/favoritos', async (req, res) => {
    const { titulo, igdb_id, cover_url, usuario_id } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [[userCheck]] = await connection.execute('SELECT id FROM usuarios WHERE id = ?', [usuario_id]);
        if (!userCheck) return res.status(401).json({ error: 'Sesión inválida. Por favor, inicia sesión de nuevo.' });

        const [[existing]] = await connection.execute(
            'SELECT id FROM juegos WHERE igdb_id = ? AND usuario_id = ?',
            [igdb_id, usuario_id]
        );
        if (existing) return res.json({ mensaje: 'Juego ya en biblioteca', id: existing.id });

        const [result] = await connection.execute(
            'INSERT INTO juegos (igdb_id, titulo, cover_url, usuario_id) VALUES (?, ?, ?, ?)',
            [igdb_id, titulo, normCover(cover_url), usuario_id]
        );
        res.json({ mensaje: 'Juego añadido a tu biblioteca', id: result.insertId });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al guardar en MySQL' });
    } finally {
        if (connection) await connection.end();
    }
});

// Eliminar juego de la biblioteca
router.delete('/favoritos/:usuario_id/:igdb_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'DELETE FROM juegos WHERE usuario_id = ? AND igdb_id = ?',
            [req.params.usuario_id, req.params.igdb_id]
        );
        res.json({ mensaje: 'Juego eliminado de la biblioteca' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar de biblioteca' });
    } finally {
        if (connection) await connection.end();
    }
});

// Obtener biblioteca de un usuario
router.get('/favoritos/:usuario_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM juegos WHERE usuario_id = ? ORDER BY fecha DESC',
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: 'Error al leer biblioteca' });
    } finally {
        if (connection) await connection.end();
    }
});

// Obtener favoritos destacados
router.get('/usuario/:id/favoritos-destacados', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT igdb_id, titulo, cover_url, orden FROM favoritos_destacados WHERE usuario_id = ? ORDER BY orden ASC LIMIT 4',
            [req.params.id]
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener favoritos destacados' });
    } finally {
        if (connection) await connection.end();
    }
});

// Guardar favoritos destacados
router.put('/usuario/:id/favoritos-destacados', async (req, res) => {
    const { favoritos } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.beginTransaction();
        await connection.execute('DELETE FROM favoritos_destacados WHERE usuario_id = ?', [req.params.id]);
        for (let i = 0; i < Math.min((favoritos || []).length, 4); i++) {
            const { igdb_id, titulo, cover_url } = favoritos[i];
            await connection.execute(
                'INSERT INTO favoritos_destacados (usuario_id, igdb_id, titulo, cover_url, orden) VALUES (?, ?, ?, ?, ?)',
                [req.params.id, igdb_id, titulo, normCover(cover_url), i]
            );
        }
        await connection.commit();
        res.json({ mensaje: 'Favoritos actualizados' });
    } catch (error) {
        if (connection) await connection.rollback();
        res.status(500).json({ error: 'Error al actualizar favoritos' });
    } finally {
        if (connection) await connection.end();
    }
});

module.exports = router;
