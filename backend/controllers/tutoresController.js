const oracledb = require('oracledb');

//Funcion para obtener todos los tutores
async function obtenerTutores(req, res) {
    let connection;
    try {
        connection = await require('oracledb').getConnection();
        const sql = `SELECT * FROM tutores ORDER BY id_tutor DESC`;
        const result = await connection.execute(sql, [], { outFormat: require('oracledb').OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error al obtener tutores:', error);
        res.status(500).json({ error: 'Error al consultar tutores' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

//Funcion para crear un nuevo tutor
async function crearTutor(req, res) {
    let connection;
    try {
        const { dni, nombres, apellidos, telefono, correo, direccion } = req.body;
        
        connection = await oracledb.getConnection();
        
        const sql = `INSERT INTO tutores (dni, nombres, apellidos, telefono, correo, direccion) 
                     VALUES (:1, :2, :3, :4, :5, :6)`;
        const binds = [dni, nombres, apellidos, telefono, correo, direccion];
        
        const result = await connection.execute(sql, binds, { autoCommit: true });
        
        res.status(201).json({ 
            mensaje: 'Tutor registrado exitosamente', 
            filasInsertadas: result.rowsAffected 
        });
    } catch (error) {
        console.error('Error al crear tutor:', error);

        if (error.message && error.message.includes('ORA-00001')) {
            return res.status(400).json({ error: 'El DNI o el correo ya está registrado' });
        }
        res.status(500).json({ error: 'Error al guardar en la base de datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function actualizarTutor(req, res) {
    let connection;
    try {
        const { id } = req.params;
        const { dni, nombres, apellidos, telefono, correo, direccion } = req.body;
        
        connection = await require('oracledb').getConnection();
        
        const sql = `
            UPDATE tutores 
            SET dni = :1, nombres = :2, apellidos = :3, telefono = :4, correo = :5, direccion = :6
            WHERE id_tutor = :7
        `;
        
        const binds = [dni, nombres, apellidos, telefono, correo, direccion, id];
        const result = await connection.execute(sql, binds, { autoCommit: true });
        
        if (result.rowsAffected === 0) {
            return res.status(404).json({ error: 'Tutor no encontrado' });
        }

        res.status(200).json({ mensaje: 'Tutor actualizado exitosamente' });
    } catch (error) {
        console.error('Error al actualizar tutor:', error);
        res.status(500).json({ error: 'Error al actualizar datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = {
    obtenerTutores,
    crearTutor,
    actualizarTutor
};