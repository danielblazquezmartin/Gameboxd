const mysql = require('mysql2/promise');

const dbConfig = {
    host: 'host.docker.internal',
    user: 'root',
    password: '',
    database: 'gameboxd',
    port: 3306,
    charset: 'utf8mb4'
};

module.exports = { mysql, dbConfig };
