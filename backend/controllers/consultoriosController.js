const oracledb = require('oracledb');

async function obtenerConsultorios(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const sql = `SELECT id_consultorio, nombre FROM consultorios`;
        const result = await connection.execute(sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error al obtener consultorios:', error);
        res.status(500).json({ error: 'Error al consultar los consultorios.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = { obtenerConsultorios };