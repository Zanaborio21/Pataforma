const oracledb = require('oracledb');

async function crearCita(req, res) {
    let connection;
    try {
        const { id_paciente, id_usuario, id_consultorio, id_tipo, fecha_hora_inicio, fecha_hora_fin, motivo } = req.body;
        
        connection = await oracledb.getConnection();
        const options = { outFormat: oracledb.OUT_FORMAT_OBJECT };

        const sqlDoctor = `
            SELECT COUNT(*) AS TOTAL 
            FROM citas 
            WHERE id_usuario = :1 
            AND estado != 'Cancelada' 
            AND (fecha_hora_inicio < TO_TIMESTAMP(:2, 'YYYY-MM-DD HH24:MI:SS') 
                 AND fecha_hora_fin > TO_TIMESTAMP(:3, 'YYYY-MM-DD HH24:MI:SS'))
        `;
        const resultDoctor = await connection.execute(sqlDoctor, [id_usuario, fecha_hora_fin, fecha_hora_inicio], options);
        if (resultDoctor.rows[0].TOTAL > 0) {
            return res.status(409).json({ error: 'El veterinario ya tiene una cita asignada en ese horario.' });
        }

        const sqlConsultorio = `
            SELECT COUNT(*) AS TOTAL 
            FROM citas 
            WHERE id_consultorio = :1 
            AND estado != 'Cancelada' 
            AND (fecha_hora_inicio < TO_TIMESTAMP(:2, 'YYYY-MM-DD HH24:MI:SS') 
                 AND fecha_hora_fin > TO_TIMESTAMP(:3, 'YYYY-MM-DD HH24:MI:SS'))
        `;
        const resultConsultorio = await connection.execute(sqlConsultorio, [id_consultorio, fecha_hora_fin, fecha_hora_inicio], options);
        if (resultConsultorio.rows[0].TOTAL > 0) {
            return res.status(409).json({ error: 'El consultorio seleccionado se encuentra ocupado en ese horario.' });
        }

        // Validación de aforo para citas de peluquería maximo 5 mascotas
        const sqlAforo = `
            SELECT COUNT(*) AS TOTAL 
            FROM citas c
            JOIN tipos_cita t ON c.id_tipo = t.id_tipo
            WHERE t.nombre LIKE '%Peluquería%' 
            AND c.estado != 'Cancelada'
            AND (c.fecha_hora_inicio < TO_TIMESTAMP(:1, 'YYYY-MM-DD HH24:MI:SS') 
                 AND c.fecha_hora_fin > TO_TIMESTAMP(:2, 'YYYY-MM-DD HH24:MI:SS'))
        `;
        const resultAforo = await connection.execute(sqlAforo, [fecha_hora_fin, fecha_hora_inicio], options);
        if (resultAforo.rows[0].TOTAL >= 5) {
            return res.status(409).json({ error: 'Aforo máximo de peluquería (5 mascotas) alcanzado para este horario.' });
        }

        const sqlInsert = `
            INSERT INTO citas (id_paciente, id_usuario, id_consultorio, id_tipo, fecha_hora_inicio, fecha_hora_fin, motivo, estado) 
            VALUES (:1, :2, :3, :4, TO_TIMESTAMP(:5, 'YYYY-MM-DD HH24:MI:SS'), TO_TIMESTAMP(:6, 'YYYY-MM-DD HH24:MI:SS'), :7, 'Pendiente')
        `;
        const binds = [id_paciente, id_usuario, id_consultorio, id_tipo, fecha_hora_inicio, fecha_hora_fin, motivo];
        
        await connection.execute(sqlInsert, binds, { autoCommit: true });
        res.status(201).json({ mensaje: 'Cita médica agendada exitosamente.' });

    } catch (error) {
        console.error('Error al crear cita:', error);
        res.status(500).json({ error: 'Error interno al registrar la cita.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function obtenerCitas(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        
        const sql = `
            SELECT 
                c.id_cita, 
                c.id_paciente, -- AGREGA ESTA LÍNEA AQUÍ
                TO_CHAR(c.fecha_hora_inicio, 'YYYY-MM-DD"T"HH24:MI:SS') AS "start", 
                TO_CHAR(c.fecha_hora_fin, 'YYYY-MM-DD"T"HH24:MI:SS') AS "end", 
                c.motivo, 
                c.estado,
                p.nombre AS paciente, 
                u.nombres || ' ' || u.apellidos AS veterinario,
                con.nombre AS consultorio,
                t.nombre AS tipo_cita,
                t.color_calendario AS "color",
                tu.nombres || ' ' || tu.apellidos AS tutor,
                tu.telefono AS telefono_tutor
            FROM citas c
            JOIN pacientes p ON c.id_paciente = p.id_paciente
            LEFT JOIN tutores tu ON p.id_tutor = tu.id_tutor
            JOIN usuarios u ON c.id_usuario = u.id_usuario
            JOIN consultorios con ON c.id_consultorio = con.id_consultorio
            JOIN tipos_cita t ON c.id_tipo = t.id_tipo
            WHERE c.estado != 'Cancelada'
        `;
        
        const result = await connection.execute(sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
        
    } catch (error) {
        console.error('Error al obtener citas:', error);
        res.status(500).json({ error: 'Error interno al consultar la agenda médica.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function actualizarEstadoCita(req, res) {
    let connection;
    try {
        const { id } = req.params;
        const { estado } = req.body;

        connection = await oracledb.getConnection();
        
        const sql = `
            UPDATE citas 
            SET estado = :1 
            WHERE id_cita = :2
        `;
        
        const result = await connection.execute(sql, [estado, id], { autoCommit: true });

        if (result.rowsAffected === 0) {
            return res.status(404).json({ error: 'Cita no encontrada.' });
        }

        res.status(200).json({ mensaje: 'Estado actualizado correctamente.' });

    } catch (error) {
        console.error('Error al actualizar estado de la cita:', error);
        res.status(500).json({ error: 'Error interno al actualizar la cita.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = {
    crearCita,
    obtenerCitas,
    actualizarEstadoCita
};