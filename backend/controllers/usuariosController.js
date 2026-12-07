const oracledb = require('oracledb');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

async function crearUsuario(req, res) {
    let connection;
    try {
        const { dni, nombres, apellidos, telefono, direccion, correo, password, rolesSeleccionados } = req.body;
        
        const salt = await bcrypt.genSalt(10);
        const password_hash = await bcrypt.hash(password, salt);
        
        connection = await oracledb.getConnection();
        
        // Insertamos el usuario con ESTADO = 1 por defecto y capturamos su ID
        const sqlUsuario = `INSERT INTO usuarios (dni, nombres, apellidos, telefono, direccion, correo, password_hash, estado) 
                            VALUES (:1, :2, :3, :4, :5, :6, :7, 1)
                            RETURNING id_usuario INTO :8`;
                            
        const bindsUsuario = [
            dni, nombres, apellidos, telefono, direccion, correo, password_hash,
            { type: oracledb.NUMBER, dir: oracledb.BIND_OUT }
        ];
        
        // autoCommit en false porque la transacción continúa
        const resultUsuario = await connection.execute(sqlUsuario, bindsUsuario, { autoCommit: false });
        const nuevoIdUsuario = resultUsuario.outBinds[0][0];

        // Insertamos cada rol seleccionado en la tabla intermedia mediante un bucle
        const sqlRol = `INSERT INTO usuario_rol (id_usuario, id_rol) VALUES (:1, :2)`;
        for (const idRol of rolesSeleccionados) {
            await connection.execute(sqlRol, [nuevoIdUsuario, idRol], { autoCommit: false });
        }

        // Confirmamos todas las operaciones
        await connection.commit();
        
        res.status(201).json({ 
            mensaje: 'Usuario y roles registrados exitosamente' 
        });
    } catch (error) {
        console.error('Error al crear usuario:', error);
        if (connection) {
            try { await connection.rollback(); } catch(e) { console.error(e); }
        }
        if (error.message && error.message.includes('ORA-00001')) {
            return res.status(400).json({ error: 'El DNI o el correo ya está registrado' });
        }
        res.status(500).json({ error: 'Error interno al registrar el usuario' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function obtenerUsuarios(req, res) {
    let connection;
    try {
        connection = await require('oracledb').getConnection();
        
        const sql = `
            SELECT u.id_usuario, u.dni, u.nombres, u.apellidos, u.correo, u.telefono, u.direccion, u.estado,
                   LISTAGG(r.nombre, ', ') WITHIN GROUP (ORDER BY r.nombre) as roles,
                   LISTAGG(TO_CHAR(r.id_rol), ',') WITHIN GROUP (ORDER BY r.nombre) as id_roles
            FROM usuarios u
            LEFT JOIN usuario_rol ur ON u.id_usuario = ur.id_usuario
            LEFT JOIN roles r ON ur.id_rol = r.id_rol
            GROUP BY u.id_usuario, u.dni, u.nombres, u.apellidos, u.correo, u.telefono, u.direccion, u.estado
        `;
        
        const result = await connection.execute(sql, [], { outFormat: require('oracledb').OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error al obtener usuarios:', error);
        res.status(500).json({ error: 'Error interno al consultar la base de datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}


async function loginUsuario(req, res) {
    let connection;
    try {
        const { correo, password } = req.body;
        
        connection = await require('oracledb').getConnection();
        
        // 1. Asegurarnos de pedir el campo u.estado en la consulta
        const sql = `
            SELECT u.id_usuario, u.nombres, u.apellidos, u.password_hash, u.estado,
                   LISTAGG(r.nombre, ', ') WITHIN GROUP (ORDER BY r.nombre) as roles
            FROM usuarios u
            LEFT JOIN usuario_rol ur ON u.id_usuario = ur.id_usuario
            LEFT JOIN roles r ON ur.id_rol = r.id_rol
            WHERE u.correo = :1
            GROUP BY u.id_usuario, u.nombres, u.apellidos, u.password_hash, u.estado
        `;
        
        const result = await connection.execute(sql, [correo], { outFormat: require('oracledb').OUT_FORMAT_OBJECT });
        
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
        }

        const usuario = result.rows[0];

        // 2. ¡AQUÍ ESTÁ LA MAGIA! Bloqueamos si el estado es 0 (Inactivo)
        if (usuario.ESTADO === 0) {
            return res.status(403).json({ error: 'Su cuenta ha sido desactivada. Contacte al administrador.' });
        }

        // 3. Si está activo, recién ahí verificamos la contraseña
        const bcrypt = require('bcryptjs');
        const validPassword = await bcrypt.compare(password, usuario.PASSWORD_HASH);
        
        if (!validPassword) {
            return res.status(401).json({ error: 'Correo o contraseña incorrectos' });
        }

        // 4. Generamos el token (asegúrate de tener jsonwebtoken instalado y requerido)
        const jwt = require('jsonwebtoken');
        const token = jwt.sign(
            { id: usuario.ID_USUARIO, roles: usuario.ROLES },
            'Clavesita',
            { expiresIn: '8h' }
        );

        res.status(200).json({
            mensaje: 'Login exitoso',
            token,
            usuario: {
                id: usuario.ID_USUARIO,
                nombres: usuario.NOMBRES,
                apellidos: usuario.APELLIDOS,
                roles: usuario.ROLES
            }
        });

    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function actualizarPerfil(req, res) {
    let connection;
    try {
        // Recibimos el ID del usuario y los nuevos datos a actualizar
        const { id_usuario, telefono, correo } = req.body;
        
        connection = await oracledb.getConnection();
        
        const sql = `
            UPDATE usuarios 
            SET telefono = :1, correo = :2 
            WHERE id_usuario = :3
        `;
        
        // Usamos autoCommit: true porque es una sola tabla
        const result = await connection.execute(sql, [telefono, correo, id_usuario], { autoCommit: true });
        
        if (result.rowsAffected === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.status(200).json({ mensaje: 'Datos actualizados exitosamente' });
    } catch (error) {
        console.error('Error al actualizar perfil:', error);
        res.status(500).json({ error: 'Error interno al actualizar datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function actualizarRoles(req, res) {
    let connection;
    try {
        const { id } = req.params;
        const { rolesSeleccionados } = req.body;
        
        connection = await require('oracledb').getConnection();
        
        await connection.execute(
            `DELETE FROM usuario_rol WHERE id_usuario = :1`, 
            [id], 
            { autoCommit: false }
        );
        
        if (rolesSeleccionados && rolesSeleccionados.length > 0) {
            const sqlInsert = `INSERT INTO usuario_rol (id_usuario, id_rol) VALUES (:1, :2)`;
            for (const idRol of rolesSeleccionados) {
                await connection.execute(sqlInsert, [id, idRol], { autoCommit: false });
            }
        }
        
        await connection.commit();
        res.status(200).json({ mensaje: 'Roles actualizados exitosamente' });
        
    } catch (error) {
        console.error('Error al actualizar roles:', error);
        if (connection) {
            try { await connection.rollback(); } catch(e) { console.error(e); }
        }
        res.status(500).json({ error: 'Error interno al actualizar roles' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function actualizarUsuarioAdmin(req, res) {
    let connection;
    try {
        const { id } = req.params;
        const { dni, nombres, apellidos, telefono, direccion, correo } = req.body;
        
        connection = await require('oracledb').getConnection();
        
        const sql = `
            UPDATE usuarios 
            SET dni = :1, nombres = :2, apellidos = :3, telefono = :4, direccion = :5, correo = :6
            WHERE id_usuario = :7
        `;
        
        const binds = [dni, nombres, apellidos, telefono, direccion, correo, id];
        const result = await connection.execute(sql, binds, { autoCommit: true });
        
        if (result.rowsAffected === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.status(200).json({ mensaje: 'Datos actualizados exitosamente' });
    } catch (error) {
        console.error('Error al actualizar datos del usuario:', error);
        res.status(500).json({ error: 'Error interno al actualizar datos' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function cambiarEstadoUsuario(req, res) {
    let connection;
    try {
        const { id } = req.params;
        const { estado } = req.body; // Recibimos 1 (Activo) o 0 (Inactivo)
        
        connection = await require('oracledb').getConnection();
        
        const sql = `UPDATE usuarios SET estado = :1 WHERE id_usuario = :2`;
        const result = await connection.execute(sql, [estado, id], { autoCommit: true });
        
        if (result.rowsAffected === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }

        res.status(200).json({ mensaje: 'Estado del usuario actualizado' });
    } catch (error) {
        console.error('Error al cambiar estado:', error);
        res.status(500).json({ error: 'Error interno al actualizar estado' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = {
    crearUsuario,
    obtenerUsuarios,
    loginUsuario,
    actualizarUsuarioAdmin,
    cambiarEstadoUsuario,
    actualizarPerfil,
    actualizarRoles
};