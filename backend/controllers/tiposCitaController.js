const oracledb = require('oracledb');

async function obtenerTiposCita(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const sql = `SELECT id_tipo, nombre, duracion_minutos, color_calendario FROM tipos_cita`;
        const result = await connection.execute(sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error al obtener tipos de cita:', error);
        res.status(500).json({ error: 'Error al consultar los tipos de cita.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = { obtenerTiposCita };