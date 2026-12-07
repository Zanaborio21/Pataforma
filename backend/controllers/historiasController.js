const oracledb = require('oracledb');

async function crearHistoria(req, res) {
    let connection;
    try {
        const { id_cita, temperatura, frecuencia_cardiaca, frecuencia_respiratoria, anamnesis, diagnostico } = req.body;
        connection = await oracledb.getConnection();
        
        const sql = `
            INSERT INTO historias_clinicas 
            (id_cita, temperatura, frecuencia_cardiaca, frecuencia_respiratoria, anamnesis, diagnostico) 
            VALUES (:1, :2, :3, :4, :5, :6)
        `;
        
        await connection.execute(sql, 
            [id_cita, temperatura, frecuencia_cardiaca, frecuencia_respiratoria, anamnesis, diagnostico], 
            { autoCommit: true }
        );
        
        res.status(201).json({ mensaje: 'Historia clínica guardada correctamente.' });
    } catch (error) {
        console.error('Error al crear historia clínica:', error);
        // ORA-00001 indica que ya existe un registro con ese id_cita (por el UNIQUE)
        if (error.errorNum === 1) {
            return res.status(400).json({ error: 'Esta cita ya tiene una historia clínica registrada.' });
        }
        res.status(500).json({ error: 'Error interno al guardar la historia.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function obtenerHistoriaPorCita(req, res) {
    let connection;
    try {
        const { id_cita } = req.params;
        connection = await oracledb.getConnection();
        
        const sql = `SELECT * FROM historias_clinicas WHERE id_cita = :1`;
        const result = await connection.execute(sql, [id_cita], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        
        if (result.rows.length === 0) {
            return res.status(404).json({ mensaje: 'No hay historia clínica registrada para esta cita.' });
        }
        
        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error al obtener historia clínica:', error);
        res.status(500).json({ error: 'Error interno al consultar la historia.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function obtenerHistoriasPorPaciente(req, res) {
    let connection;
    try {
        const { id_paciente } = req.params;
        connection = await oracledb.getConnection();
        
        const sql = `
            SELECT 
                h.id_historia,
                h.temperatura,
                h.frecuencia_cardiaca,
                h.frecuencia_respiratoria,
                h.anamnesis,
                h.diagnostico,
                TO_CHAR(h.fecha_registro, 'DD/MM/YYYY') AS fecha_registro,
                TO_CHAR(c.fecha_hora_inicio, 'DD/MM/YYYY') AS fecha_cita,
                c.motivo,
                u.nombres || ' ' || u.apellidos AS veterinario
            FROM historias_clinicas h
            JOIN citas c ON h.id_cita = c.id_cita
            JOIN usuarios u ON c.id_usuario = u.id_usuario
            WHERE c.id_paciente = :1
            ORDER BY c.fecha_hora_inicio DESC
        `;
        
        const result = await connection.execute(sql, [id_paciente], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
        
    } catch (error) {
        console.error('Error al obtener el historial del paciente:', error);
        res.status(500).json({ error: 'Error interno al consultar el historial.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = { crearHistoria, 
                   obtenerHistoriaPorCita,
                   obtenerHistoriasPorPaciente
};