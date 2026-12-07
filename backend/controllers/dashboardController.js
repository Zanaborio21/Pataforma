const oracledb = require('oracledb');

async function obtenerEstadisticas(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        
        // Hacemos el conteo de las 3 tablas principales
        const resultPacientes = await connection.execute(`SELECT COUNT(*) as total FROM pacientes`);
        const resultTutores = await connection.execute(`SELECT COUNT(*) as total FROM tutores`);
        const resultUsuarios = await connection.execute(`SELECT COUNT(*) as total FROM usuarios`);

        res.status(200).json({
            totalPacientes: resultPacientes.rows[0][0],
            totalTutores: resultTutores.rows[0][0],
            totalUsuarios: resultUsuarios.rows[0][0]
        });
    } catch (error) {
        console.error('Error al cargar estadísticas:', error);
        res.status(500).json({ error: 'Error al consultar estadísticas' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = { obtenerEstadisticas };