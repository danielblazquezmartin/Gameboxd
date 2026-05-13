// Punto de entrada del servidor Express.
// Registra todos los routers bajo el prefijo /api y arranca en el puerto 4000.
const express = require('express');
const cors = require('cors');
require('dotenv').config(); // Carga las variables de entorno desde .env (TWITCH_CLIENT_ID, etc.)

const app = express();
app.use(cors());
// Límite de 10 MB para el JSON: necesario porque las fotos de perfil se envían en base64
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Cada archivo de funcionalidades es un Express Router independiente
app.use('/api', require('./funcionalidades/juegos'));    // Búsqueda e info de juegos (IGDB/Twitch)
app.use('/api', require('./funcionalidades/resenas'));   // Reseñas y valoraciones
app.use('/api', require('./funcionalidades/biblioteca')); // Biblioteca personal y favoritos destacados
app.use('/api', require('./funcionalidades/pendientes')); // Lista de juegos pendientes (watchlist)
app.use('/api', require('./funcionalidades/listas'));    // Listas personalizadas de juegos
app.use('/api', require('./funcionalidades/usuarios'));  // Perfil, búsqueda y estadísticas de usuario
app.use('/api', require('./funcionalidades/social'));    // Seguir, notificaciones y feed de actividad
app.use('/api', require('./funcionalidades/sincronizacion'));      // Sincronizacion offline

app.listen(4000, () => console.log("Node Server en puerto 4000"));
