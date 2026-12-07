const oracledb = require('oracledb');
require('dotenv').config();

async function initialize() {
    try {
        await oracledb.createPool({
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            connectString: process.env.DB_CONNECTION_STRING,
            poolMin: 2,
            poolMax: 10,
            poolIncrement: 1
        });
        console.log('Pool de conexiones a Oracle DB iniciado correctamente.');
    } catch (err) {
        console.error('Error inicializando la base de datos: ', err.message);
    }
}

async function close() {
    try {
        await oracledb.getPool().close(0);
        console.log('Pool de conexiones cerrado.');
    } catch (err) {
        console.error('Error cerrando el pool: ', err.message);
    }
}

module.exports = {
    initialize,
    close
};