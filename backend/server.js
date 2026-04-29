const express = require('express');
const cors = require('cors');
const axios = require('axios');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const dbConfig = {
    host: 'host.docker.internal',
    user: 'root',
    password: '', 
    database: 'gameboxd',
    port: 3306
};

// RUTA: Buscar juegos (Proxy a Python)
app.get('/api/buscar/:nombre', async (req, res) => {
    try {
        const { nombre } = req.params;
        const response = await axios.get(`http://python-api:8000/api/games/search?q=${nombre}`);
        res.json(response.data);
    } catch (e) {
        res.status(500).json({ error: "Error de conexión con el servicio de búsqueda" });
    }
});

// RUTA: Guardar en la tabla 'juegos'
app.post('/api/favoritos', async (req, res) => {
    const { titulo, igdb_id, cover_url, usuario_id, puntuacion, resena } = req.body;
    let connection;

    try {
        connection = await mysql.createConnection(dbConfig);
       // Usamos ON DUPLICATE KEY UPDATE para actualizar puntuación y reseña si el juego ya existe
        const sql = `
            INSERT INTO juegos (igdb_id, titulo, cover_url, usuario_id, puntuacion, resena) 
            VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE 
                puntuacion = VALUES(puntuacion),
                resena = VALUES(resena)
        `;
        const [result] = await connection.execute(sql, [
            igdb_id, titulo, cover_url, usuario_id, puntuacion || null, resena || null
        ]);
        
        res.json({ mensaje: "Actualizado en tu biblioteca", id: result.insertId });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Error al guardar en MySQL" });
    } finally {
        if (connection) await connection.end();
    }
});

// RUTA: Obtener biblioteca de un usuario
app.get('/api/favoritos/:usuario_id', async (req, res) => {
    const { usuario_id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(
            'SELECT * FROM juegos WHERE usuario_id = ? ORDER BY fecha_agregado DESC', 
            [usuario_id]
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: "Error al leer biblioteca" });
    } finally {
        if (connection) await connection.end();
    }
});

app.listen(4000, () => console.log(" Node Server en puerto 4000"));