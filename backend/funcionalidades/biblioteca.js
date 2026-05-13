// Rutas de biblioteca personal y favoritos destacados.
// La biblioteca (tabla "juegos") almacena los juegos que el usuario ha interactuado (reseñado, etc.).
// Los favoritos destacados son los 4 juegos que el usuario pone en su perfil público.
const express = require('express');
const { withDb, withDbTransaction } = require('./db');
const router = express.Router();

// Normaliza URLs de portada sin protocolo (//images.igdb.com → https://images.igdb.com)
const normalizarPortada = (url) => {
    if (!url) return '';
    return url.startsWith('//') ? 'https:' + url : url;
};

// Crea la tabla favoritos_destacados al arrancar si no existe todavía
(async () => {
    try {
        await withDb(c => c.execute(`
            CREATE TABLE IF NOT EXISTS favoritos_destacados (
                id INT AUTO_INCREMENT PRIMARY KEY,
                usuario_id INT NOT NULL,
                igdb_id VARCHAR(100) NOT NULL,
                titulo VARCHAR(255) NOT NULL,
                cover_url TEXT,
                orden INT DEFAULT 0,
                UNIQUE KEY unique_fav (usuario_id, igdb_id)
            )
        `));
    } catch (e) { console.error('Error tabla favoritos_destacados:', e.message); }
})();

// POST /api/favoritos — Registra un juego en la biblioteca del usuario.
// Idempotente: si el juego ya está guardado devuelve su ID existente sin duplicar.
// También valida que el usuario exista (previene inserciones con sesiones inválidas).
router.post('/favoritos', async (req, res) => {
    const { titulo, igdb_id, cover_url, usuario_id } = req.body;
    try {
        const { status, data } = await withDb(async (c) => {
            const [[usuario]] = await c.execute('SELECT id FROM usuarios WHERE id = ?', [usuario_id]);
            if (!usuario) return { status: 401, data: { error: 'Sesión inválida. Por favor, inicia sesión de nuevo.' } };
            const [[existente]] = await c.execute(
                'SELECT id FROM juegos WHERE igdb_id = ? AND usuario_id = ?', [igdb_id, usuario_id]
            );
            if (existente) return { status: 200, data: { mensaje: 'Juego ya en biblioteca', id: existente.id } };
            const [resultado] = await c.execute(
                'INSERT INTO juegos (igdb_id, titulo, cover_url, usuario_id) VALUES (?, ?, ?, ?)',
                [igdb_id, titulo, normalizarPortada(cover_url), usuario_id]
            );
            return { status: 200, data: { mensaje: 'Juego añadido a tu biblioteca', id: resultado.insertId } };
        });
        res.status(status).json(data);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al guardar en MySQL' });
    }
});

// DELETE /api/favoritos/:usuario_id/:igdb_id — Elimina un juego de la biblioteca del usuario.
router.delete('/favoritos/:usuario_id/:igdb_id', async (req, res) => {
    try {
        await withDb(c => c.execute(
            'DELETE FROM juegos WHERE usuario_id = ? AND igdb_id = ?',
            [req.params.usuario_id, req.params.igdb_id]
        ));
        res.json({ mensaje: 'Juego eliminado de la biblioteca' });
    } catch {
        res.status(500).json({ error: 'Error al eliminar de biblioteca' });
    }
});

// GET /api/favoritos/:usuario_id — Lista todos los juegos guardados por el usuario, ordenados por fecha.
router.get('/favoritos/:usuario_id', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            'SELECT * FROM juegos WHERE usuario_id = ? ORDER BY fecha DESC',
            [req.params.usuario_id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al leer biblioteca' });
    }
});

// GET /api/usuario/:id/favoritos-destacados — Los 4 favoritos del perfil público, ordenados por "orden".
router.get('/usuario/:id/favoritos-destacados', async (req, res) => {
    try {
        const [rows] = await withDb(c => c.execute(
            'SELECT igdb_id, titulo, cover_url, orden FROM favoritos_destacados WHERE usuario_id = ? ORDER BY orden ASC LIMIT 4',
            [req.params.id]
        ));
        res.json(rows);
    } catch {
        res.status(500).json({ error: 'Error al obtener favoritos destacados' });
    }
});

// PUT /api/usuario/:id/favoritos-destacados — Reemplaza los 4 favoritos del perfil.
// Usa una transacción: borra los anteriores e inserta los nuevos en bloque.
// El bulk INSERT construye los placeholders dinámicamente: (?,?,?,?,?),(?,?,?,?,?),...
router.put('/usuario/:id/favoritos-destacados', async (req, res) => {
    const favoritos = (req.body.favoritos || []).slice(0, 4);
    try {
        await withDbTransaction(async (c) => {
            await c.execute('DELETE FROM favoritos_destacados WHERE usuario_id = ?', [req.params.id]);
            if (favoritos.length > 0) {
                const valores = favoritos.map(({ igdb_id, titulo, cover_url }, i) =>
                    [req.params.id, igdb_id, titulo, normalizarPortada(cover_url), i]
                );
                await c.execute(
                    `INSERT INTO favoritos_destacados (usuario_id, igdb_id, titulo, cover_url, orden) VALUES ${valores.map(() => '(?,?,?,?,?)').join(',')}`,
                    valores.flat()
                );
            }
        });
        res.json({ mensaje: 'Favoritos actualizados' });
    } catch {
        res.status(500).json({ error: 'Error al actualizar favoritos' });
    }
});

module.exports = router;
