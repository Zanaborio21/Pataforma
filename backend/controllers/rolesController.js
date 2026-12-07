const oracledb = require('oracledb');

async function obtenerRoles(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const result = await connection.execute(
            `SELECT id_rol, nombre FROM roles`,
            [],
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error al obtener roles:', error);
        res.status(500).json({ error: 'Error interno del servidor al consultar la base de datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error('Error cerrando conexion:', err); }
        }
    }
}

module.exports = {
    obtenerRoles
};