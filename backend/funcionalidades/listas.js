const express = require('express');
const { mysql, dbConfig } = require('./db');
const router = express.Router();

// Crear tablas listas y lista_juegos si no existen
(async () => {
    let c;
    try {
        c = await mysql.createConnection(dbConfig);
        await c.execute(`
            CREATE TABLE IF NOT EXISTS listas (
                id INT AUTO_INCREMENT PRIMARY KEY,
                usuario_id INT NOT NULL,
                nombre VARCHAR(255) NOT NULL,
                descripcion TEXT,
                fecha DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        await c.execute(`
            CREATE TABLE IF NOT EXISTS lista_juegos (
                id INT AUTO_INCREMENT PRIMARY KEY,
                lista_id INT NOT NULL,
                igdb_id VARCHAR(100) NOT NULL,
                titulo VARCHAR(255) NOT NULL,
                cover_url TEXT,
                UNIQUE KEY unique_lista_juego (lista_id, igdb_id)
            )
        `);
    } catch (e) { console.error('Error tablas listas:', e.message); }
    finally { if (c) await c.end(); }
})();

// Listas de un usuario (con conteo de juegos)
router.get('/listas/usuario/:usuario_id', async (req, res) => {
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
            [req.params.usuario_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener listas' });
    } finally {
        if (connection) await connection.end();
    }
});

// Qué listas del usuario contienen un juego concreto
router.get('/listas/usuario/:usuario_id/contiene/:igdb_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            `SELECT lj.lista_id FROM lista_juegos lj
             JOIN listas l ON l.id = lj.lista_id
             WHERE l.usuario_id = ? AND lj.igdb_id = ?`,
            [req.params.usuario_id, req.params.igdb_id]
        );
        res.json(rows.map(r => String(r.lista_id)));
    } catch (e) {
        res.status(500).json({ error: 'Error al verificar listas' });
    } finally {
        if (connection) await connection.end();
    }
});

// Crear lista
router.post('/listas', async (req, res) => {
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

// Editar lista
router.put('/listas/:lista_id', async (req, res) => {
    const { nombre, descripcion } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'UPDATE listas SET nombre = ?, descripcion = ? WHERE id = ?',
            [nombre, descripcion || '', req.params.lista_id]
        );
        res.json({ mensaje: 'Lista actualizada' });
    } catch (e) {
        res.status(500).json({ error: 'Error al actualizar lista' });
    } finally {
        if (connection) await connection.end();
    }
});

// Eliminar lista y sus juegos
router.delete('/listas/:lista_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute('DELETE FROM lista_juegos WHERE lista_id = ?', [req.params.lista_id]);
        await connection.execute('DELETE FROM listas WHERE id = ?', [req.params.lista_id]);
        res.json({ mensaje: 'Lista eliminada' });
    } catch (e) {
        res.status(500).json({ error: 'Error al eliminar lista' });
    } finally {
        if (connection) await connection.end();
    }
});

// Juegos de una lista
router.get('/listas/:lista_id/juegos', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM lista_juegos WHERE lista_id = ?',
            [req.params.lista_id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Error al obtener juegos de la lista' });
    } finally {
        if (connection) await connection.end();
    }
});

// Añadir juego a lista
router.post('/listas/:lista_id/juegos', async (req, res) => {
    const { igdb_id, titulo, cover_url } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'INSERT IGNORE INTO lista_juegos (lista_id, igdb_id, titulo, cover_url) VALUES (?, ?, ?, ?)',
            [req.params.lista_id, igdb_id, titulo, cover_url || '']
        );
        res.json({ mensaje: 'Juego añadido a la lista' });
    } catch (e) {
        res.status(500).json({ error: 'Error al añadir juego a la lista' });
    } finally {
        if (connection) await connection.end();
    }
});

// Eliminar juego de lista
router.delete('/listas/:lista_id/juegos/:igdb_id', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'DELETE FROM lista_juegos WHERE lista_id = ? AND igdb_id = ?',
            [req.params.lista_id, req.params.igdb_id]
        );
        res.json({ mensaje: 'Juego eliminado de la lista' });
    } catch (e) {
        res.status(500).json({ error: 'Error al eliminar juego de la lista' });
    } finally {
        if (connection) await connection.end();
    }
});

module.exports = router;
