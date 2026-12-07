const oracledb = require('oracledb');

async function obtenerPacientes(req, res) {
    let connection;
    try {
        connection = await require('oracledb').getConnection();
        
        // Usamos los nombres exactos de tu diagrama
        const sql = `
            SELECT p.id_paciente, p.nombre as nombre_paciente, p.especie, p.raza, 
                   p.fecha_nac, p.peso_kg, p.sexo, 
                   t.nombres || ' ' || t.apellidos as nombre_tutor, 
                   t.telefono as telefono_tutor
            FROM pacientes p
            LEFT JOIN tutores t ON p.id_tutor = t.id_tutor
            ORDER BY p.id_paciente DESC
        `;
        
        const result = await connection.execute(sql, [], { outFormat: require('oracledb').OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error al obtener pacientes:', error);
        res.status(500).json({ error: 'Error al consultar la base de datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function crearPaciente(req, res) {
    let connection;
    try {
        const { id_tutor, nombre, especie, raza, fecha_nac, peso_kg, sexo } = req.body;
        
        connection = await oracledb.getConnection();
        
        const sql = `INSERT INTO pacientes (id_tutor, nombre, especie, raza, fecha_nac, peso_kg, sexo) 
                     VALUES (:1, :2, :3, :4, TO_DATE(:5, 'YYYY-MM-DD'), :6, :7)`;
        const binds = [id_tutor, nombre, especie, raza, fecha_nac, peso_kg, sexo];
        
        const result = await connection.execute(sql, binds, { autoCommit: true });
        
        res.status(201).json({ 
            mensaje: 'Paciente registrado exitosamente', 
            filasInsertadas: result.rowsAffected 
        });
    } catch (error) {
        console.error('Error al crear paciente:', error);
        res.status(500).json({ error: 'Error al guardar el paciente en la base de datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function actualizarPaciente(req, res) {
    let connection;
    try {
        const { id } = req.params;
        const { nombre, especie, raza, fecha_nac, peso_kg, sexo } = req.body;
        
        connection = await require('oracledb').getConnection();
        
        // Convertimos los datos para evitar errores con Oracle
        const pesoBind = peso_kg ? parseFloat(peso_kg) : null;
        const fechaBind = fecha_nac ? new Date(fecha_nac) : null; 
        
        // Ajustamos la consulta a las columnas de tu diagrama
        const sql = `
            UPDATE pacientes 
            SET nombre = :1, especie = :2, raza = :3, 
                fecha_nac = :4, peso_kg = :5, sexo = :6
            WHERE id_paciente = :7
        `;
        
        const binds = [nombre, especie, raza, fechaBind, pesoBind, sexo, id];
        const result = await connection.execute(sql, binds, { autoCommit: true });
        
        if (result.rowsAffected === 0) {
            return res.status(404).json({ error: 'Paciente no encontrado' });
        }

        res.status(200).json({ mensaje: 'Paciente actualizado exitosamente' });
    } catch (error) {
        console.error('Error al actualizar paciente:', error);
        res.status(500).json({ error: 'Error interno al actualizar datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}


module.exports = {
    obtenerPacientes,
    crearPaciente,
    actualizarPaciente
};