// Rutas de listas personalizadas de juegos.
// Un usuario puede crear múltiples listas, cada una con un nombre, descripción y juegos.
// Tablas: listas (cabecera) + lista_juegos (juegos de cada lista).
const express = require('express');
const { withDb } = require('./db');
const router = express.Router();

// Crea las tablas listas y lista_juegos al arrancar si no existen
(async () => {
    try {
        await withDb(async (c) => {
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
        });
    } catch (e) { console.error('Error tablas listas:', e.message); }
})();

// GET /api/listas/usuario/:usuario_id — Todas las listas del usuario con el número de juegos que contiene cada una.
router.get('/listas/usuario/:usuario_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT l.*, COUNT(lj.id) as juegos_count
             FROM listas l
             LEFT JOIN lista_juegos lj ON l.id = lj.lista_id
             WHERE l.usuario_id = ?
             GROUP BY l.id
             ORDER BY l.fecha DESC`,
            [req.params.usuario_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener listas' });
    }
});

// GET /api/listas/usuario/:usuario_id/contiene/:igdb_id — IDs de las listas que ya contienen un juego concreto.
// Usado por el modal de listas para marcar con check las listas donde ya está el juego.
router.get('/listas/usuario/:usuario_id/contiene/:igdb_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            `SELECT lj.lista_id FROM lista_juegos lj
             JOIN listas l ON l.id = lj.lista_id
             WHERE l.usuario_id = ? AND lj.igdb_id = ?`,
            [req.params.usuario_id, req.params.igdb_id]
        ));
        res.json(rows.map(r => String(r.lista_id)));
    } catch {
        res.status(500).json({ error: 'Error al verificar listas' });
    }
});

// POST /api/listas — Crea una nueva lista. Devuelve el ID de la lista creada.
router.post('/listas', async (req, res) => {
    const { usuario_id, nombre, descripcion } = req.body;
    try {
        const [result] = await withDb(c => c.execute(
            'INSERT INTO listas (usuario_id, nombre, descripcion) VALUES (?, ?, ?)',
            [usuario_id, nombre, descripcion || '']
        ));
        res.json({ mensaje: 'Lista creada', id: result.insertId });
    } catch {
        res.status(500).json({ error: 'Error al crear lista' });
    }
});

// PUT /api/listas/:lista_id — Actualiza el nombre y descripción de una lista.
router.put('/listas/:lista_id', async (req, res) => {
    const { nombre, descripcion } = req.body;
    try {
        await withDb(c => c.execute(
            'UPDATE listas SET nombre = ?, descripcion = ? WHERE id = ?',
            [nombre, descripcion || '', req.params.lista_id]
        ));
        res.json({ mensaje: 'Lista actualizada' });
    } catch {
        res.status(500).json({ error: 'Error al actualizar lista' });
    }
});

// DELETE /api/listas/:lista_id — Elimina la lista y todos sus juegos en cascada (dos DELETEs dentro de una función).
router.delete('/listas/:lista_id', async (req, res) => {
    try {
        await withDb(async (c) => {
            await c.execute('DELETE FROM lista_juegos WHERE lista_id = ?', [req.params.lista_id]);
            await c.execute('DELETE FROM listas WHERE id = ?', [req.params.lista_id]);
        });
        res.json({ mensaje: 'Lista eliminada' });
    } catch {
        res.status(500).json({ error: 'Error al eliminar lista' });
    }
});

// GET /api/listas/:lista_id/juegos — Todos los juegos de una lista concreta.
router.get('/listas/:lista_id/juegos', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            'SELECT * FROM lista_juegos WHERE lista_id = ?',
            [req.params.lista_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener juegos de la lista' });
    }
});

// POST /api/listas/:lista_id/juegos — Añade un juego a una lista.
// INSERT IGNORE: no falla si el juego ya estaba en esa lista.
router.post('/listas/:lista_id/juegos', async (req, res) => {
    const { igdb_id, titulo, cover_url } = req.body;
    try {
        await withDb(c => c.execute(
            'INSERT IGNORE INTO lista_juegos (lista_id, igdb_id, titulo, cover_url) VALUES (?, ?, ?, ?)',
            [req.params.lista_id, igdb_id, titulo, cover_url || '']
        ));
        res.json({ mensaje: 'Juego añadido a la lista' });
    } catch {
        res.status(500).json({ error: 'Error al añadir juego a la lista' });
    }
});

// DELETE /api/listas/:lista_id/juegos/:igdb_id — Elimina un juego de una lista.
router.delete('/listas/:lista_id/juegos/:igdb_id', async (req, res) => {
    try {
        await withDb(c => c.execute(
            'DELETE FROM lista_juegos WHERE lista_id = ? AND igdb_id = ?',
            [req.params.lista_id, req.params.igdb_id]
        ));
        res.json({ mensaje: 'Juego eliminado de la lista' });
    } catch {
        res.status(500).json({ error: 'Error al eliminar juego de la lista' });
    }
});

module.exports = router;
