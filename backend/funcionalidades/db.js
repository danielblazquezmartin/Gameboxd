// Helpers de conexión a MySQL.
// Usar siempre withDb o withDbTransaction en lugar de crear conexiones manualmente.
const mysql = require('mysql2/promise');
require('dotenv').config();

const dbConfig = {
    host: 'host.docker.internal', // En Docker, apunta al MySQL del host
    user: 'root',
    password: process.env.DATABASE_PASSWORD || '',
    database: 'gameboxd',
    port: 3306,
    charset: 'utf8mb4'
};

// Crea una conexión, ejecuta fn(conexion) y la cierra siempre (incluso si fn lanza un error).
// Uso: const [rows] = await withDb(c => c.execute('SELECT ...', [params]));
async function withDb(fn) {
    const c = await mysql.createConnection(dbConfig);
    try { return await fn(c); }
    finally { await c.end(); }
}

// Como withDb, pero envuelve la ejecución en una transacción.
// Si fn lanza un error se hace rollback automáticamente; si no, commit.
// Uso: await withDbTransaction(async (c) => { await c.execute(...); await c.execute(...); });
async function withDbTransaction(fn) {
    const c = await mysql.createConnection(dbConfig);
    await c.beginTransaction();
    try {
        const result = await fn(c);
        await c.commit();
        return result;
    } catch (e) {
        await c.rollback();
        throw e;
    } finally {
        await c.end();
    }
}

module.exports = { mysql, dbConfig, withDb, withDbTransaction };
