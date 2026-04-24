const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Conexión a Supabase
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

// RUTA 1: Buscar juegos (llama a Python -> IGDB)
app.get('/api/buscar/:nombre', async (req, res) => {
    try {
        const { nombre } = req.params;
        const response = await axios.get(`http://python-api:8000/search/${nombre}`);
        res.json(response.data);
    } catch (e) {
        res.status(500).json({ error: "Error buscando en IGDB" });
    }
});

// RUTA 2: Guardar en Favoritos (va a Supabase)
app.post('/api/favoritos', async (req, res) => {
    const { name, rating, image_url } = req.body;
    const { data, error } = await supabase
        .from('games')
        .insert([{ name, rating, image_url }]);
    
    if (error) return res.status(500).json(error);
    res.json({ mensaje: "¡Guardado en la nube!" });
});

// RUTA 3: Ver mis favoritos (trae de Supabase)
app.get('/api/favoritos', async (req, res) => {
    const { data, error } = await supabase.from('games').select('*');
    if (error) return res.status(500).json(error);
    res.json(data);
});

app.listen(4000, () => console.log("Backend conectado a Supabase y listo"));