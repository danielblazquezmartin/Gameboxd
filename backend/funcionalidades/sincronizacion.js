// Endpoint para sincronizar cambios hechos offline
// Recibe cambios del frontend que se hicieron sin conexion y los procesa

const express = require('express');
const { withDb } = require('./db');

const router = express.Router();

// POST /api/sync - Recibir y procesar cambios offline
router.post('/sync', async (req, res) => {
  try {
    const { cambios } = req.body; // Array de cambios: { metodo, endpoint, datos }

    if (!Array.isArray(cambios) || cambios.length === 0) {
      return res.json({ exito: true, sincronizados: 0 });
    }

    let sincronizados = 0;
    const errores = [];

    for (const cambio of cambios) {
      try {
        const { metodo, endpoint, datos } = cambio;

        // Procesar segun el tipo de cambio
        if (endpoint.includes('/favoritos') && metodo === 'POST') {
          await withDb(async (c) => {
            await c.execute(
              'INSERT IGNORE INTO juegos (igdb_id, titulo, cover_url, usuario_id) VALUES (?, ?, ?, ?)',
              [datos.igdb_id, datos.titulo, datos.cover_url, datos.usuario_id]
            );
          });
          sincronizados++;
        } else if (endpoint.includes('/resenas') && metodo === 'POST') {
          await withDb(async (c) => {
            await c.execute(
              `INSERT INTO resenas (usuario_id, juego_id, puntuacion, resena, fecha_creada)
               VALUES (?, ?, ?, ?, NOW())
               ON DUPLICATE KEY UPDATE
               puntuacion = ?, resena = ?, fecha_actualizada = CURRENT_TIMESTAMP`,
              [datos.usuario_id, datos.juego_id, datos.puntuacion, datos.resena, datos.puntuacion, datos.resena]
            );
          });
          sincronizados++;
        } else if (endpoint.includes('/seguir') && metodo === 'POST') {
          await withDb(async (c) => {
            await c.execute(
              'INSERT IGNORE INTO seguidores (seguidor_id, seguido_id) VALUES (?, ?)',
              [datos.seguidor_id, datos.seguido_id]
            );
          });
          sincronizados++;
        } else if (endpoint.includes('/seguir') && metodo === 'DELETE') {
          await withDb(async (c) => {
            await c.execute(
              'DELETE FROM seguidores WHERE seguidor_id = ? AND seguido_id = ?',
              [datos.seguidor_id, datos.seguido_id]
            );
          });
          sincronizados++;
        } else if (endpoint.includes('/listas') && metodo === 'POST') {
          await withDb(async (c) => {
            await c.execute(
              'INSERT INTO listas (usuario_id, nombre, descripcion) VALUES (?, ?, ?)',
              [datos.usuario_id, datos.nombre, datos.descripcion]
            );
          });
          sincronizados++;
        } else if (endpoint.includes('/pendientes') && metodo === 'POST') {
          await withDb(async (c) => {
            await c.execute(
              'INSERT IGNORE INTO pendientes (usuario_id, igdb_id, titulo, cover_url) VALUES (?, ?, ?, ?)',
              [datos.usuario_id, datos.igdb_id, datos.titulo, datos.cover_url]
            );
          });
          sincronizados++;
        } else {
          errores.push({ endpoint, error: 'Tipo de cambio no reconocido' });
        }
      } catch (error) {
        errores.push({ endpoint: cambio.endpoint, error: error.message });
      }
    }

    res.json({
      exito: true,
      sincronizados,
      errores: errores.length > 0 ? errores : undefined,
    });
  } catch (error) {
    console.error('Error en sincronizacion:', error);
    res.status(500).json({ error: 'Error en sincronizacion' });
  }
});

module.exports = router;
