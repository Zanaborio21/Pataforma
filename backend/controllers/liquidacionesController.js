const oracledb = require('oracledb');

async function listarCitasPendientes(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const sql = `
            SELECT
                c.id_cita,
                TO_CHAR(c.fecha_hora_inicio, 'DD/MM/YYYY HH24:MI') AS fecha_cita,
                c.estado,
                p.nombre AS paciente,
                t.id_tutor,
                t.nombres || ' ' || t.apellidos AS tutor,
                tc.nombre AS tipo_cita,
                tc.precio_base AS costo_consulta,
                NVL((
                    SELECT SUM(m.cantidad * i.precio_unitario)
                    FROM movimientos_inventario m
                    JOIN insumos_clinicos i ON m.id_insumo = i.id_insumo
                    WHERE m.id_cita = c.id_cita AND m.tipo_movimiento = 'SALIDA'
                ), 0) AS total_insumos
            FROM citas c
            JOIN pacientes p ON c.id_paciente = p.id_paciente
            JOIN tutores t ON p.id_tutor = t.id_tutor
            JOIN tipos_cita tc ON c.id_tipo = tc.id_tipo
            LEFT JOIN liquidaciones l ON c.id_cita = l.id_cita
            WHERE l.id_liquidacion IS NULL
              AND c.estado IN ('Pendiente', 'En Curso', 'Finalizada')
            ORDER BY c.fecha_hora_inicio DESC
        `;
        const result = await connection.execute(sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al listar citas pendientes de liquidación.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function generarLiquidacion(req, res) {
    let connection;
    try {
        const { id_cita, metodo_pago } = req.body;
        connection = await oracledb.getConnection();

        const sqlCita = `
            SELECT
                c.id_cita,
                p.id_tutor,
                tc.nombre AS tipo_cita,
                tc.precio_base
            FROM citas c
            JOIN pacientes p ON c.id_paciente = p.id_paciente
            JOIN tipos_cita tc ON c.id_tipo = tc.id_tipo
            WHERE c.id_cita = :1
        `;
        const citaRes = await connection.execute(sqlCita, [Number(id_cita)], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        if (citaRes.rows.length === 0) {
            return res.status(404).json({ error: 'Cita no encontrada.' });
        }

        const cita = citaRes.rows[0];
        const costoConsulta = Number(cita.PRECIO_BASE);

        const sqlInsumos = `
            SELECT
                i.nombre AS concepto,
                SUM(m.cantidad) AS cantidad,
                i.precio_unitario,
                SUM(m.cantidad * i.precio_unitario) AS subtotal
            FROM movimientos_inventario m
            JOIN insumos_clinicos i ON m.id_insumo = i.id_insumo
            WHERE m.id_cita = :1 AND m.tipo_movimiento = 'SALIDA'
            GROUP BY i.nombre, i.precio_unitario
        `;
        const insumosRes = await connection.execute(sqlInsumos, [Number(id_cita)], { outFormat: oracledb.OUT_FORMAT_OBJECT });

        const totalInsumos = insumosRes.rows.reduce((acc, row) => acc + Number(row.SUBTOTAL), 0);
        const totalGeneral = costoConsulta + totalInsumos;

        const sqlInsertLiq = `
            INSERT INTO liquidaciones (id_cita, id_tutor, costo_consulta, total_insumos, total_general, metodo_pago, estado)
            VALUES (:1, :2, :3, :4, :5, :6, 'Cerrada')
            RETURNING id_liquidacion INTO :7
        `;
        const liqRes = await connection.execute(
            sqlInsertLiq,
            [
                Number(id_cita),
                cita.ID_TUTOR,
                costoConsulta,
                totalInsumos,
                totalGeneral,
                metodo_pago || 'Efectivo',
                { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
            ],
            { autoCommit: false }
        );

        const idLiquidacion = liqRes.outBinds[0][0];

        await connection.execute(
            `INSERT INTO detalle_liquidacion (id_liquidacion, concepto, tipo_item, cantidad, precio_unitario, subtotal)
             VALUES (:1, :2, 'SERVICIO', 1, :3, :4)`,
            [idLiquidacion, 'Atención: ' + cita.TIPO_CITA, costoConsulta, costoConsulta],
            { autoCommit: false }
        );

        for (const item of insumosRes.rows) {
            await connection.execute(
                `INSERT INTO detalle_liquidacion (id_liquidacion, concepto, tipo_item, cantidad, precio_unitario, subtotal)
                 VALUES (:1, :2, 'INSUMO', :3, :4, :5)`,
                [idLiquidacion, item.CONCEPTO, Number(item.CANTIDAD), Number(item.PRECIO_UNITARIO), Number(item.SUBTOTAL)],
                { autoCommit: false }
            );
        }

        await connection.execute(
            `UPDATE citas SET estado = 'Finalizada' WHERE id_cita = :1`,
            [Number(id_cita)],
            { autoCommit: false }
        );

        await connection.commit();
        res.status(201).json({
            mensaje: 'Liquidación interna generada correctamente.',
            id_liquidacion: idLiquidacion,
            total_general: totalGeneral
        });
    } catch (error) {
        if (connection) {
            try { await connection.rollback(); } catch (e) { console.error(e); }
        }
        console.error(error);
        if (error.errorNum === 1) {
            return res.status(400).json({ error: 'Esta cita ya cuenta con una liquidación emitida.' });
        }
        res.status(500).json({ error: 'Error al generar la liquidación interna.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function listarLiquidaciones(req, res) {
    let connection;
    try {
        const { desde, hasta } = req.query;
        connection = await oracledb.getConnection();

        let sql = `
            SELECT
                l.id_liquidacion,
                l.id_cita,
                TO_CHAR(l.fecha_emision, 'DD/MM/YYYY HH24:MI') AS fecha_emision,
                t.nombres || ' ' || t.apellidos AS tutor,
                t.dni,
                p.nombre AS paciente,
                l.costo_consulta,
                l.total_insumos,
                l.total_general,
                l.metodo_pago,
                l.estado
            FROM liquidaciones l
            JOIN citas c ON l.id_cita = c.id_cita
            JOIN pacientes p ON c.id_paciente = p.id_paciente
            JOIN tutores t ON l.id_tutor = t.id_tutor
            WHERE 1 = 1
        `;
        const binds = [];
        if (desde) {
            binds.push(desde);
            sql += ` AND TRUNC(l.fecha_emision) >= TO_DATE(:${binds.length}, 'YYYY-MM-DD')`;
        }
        if (hasta) {
            binds.push(hasta);
            sql += ` AND TRUNC(l.fecha_emision) <= TO_DATE(:${binds.length}, 'YYYY-MM-DD')`;
        }
        sql += ` ORDER BY l.fecha_emision DESC`;

        const result = await connection.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al listar liquidaciones.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function obtenerDetalle(req, res) {
    let connection;
    try {
        const { id } = req.params;
        connection = await oracledb.getConnection();

        const sqlCab = `
            SELECT
                l.id_liquidacion,
                l.id_cita,
                TO_CHAR(l.fecha_emision, 'DD/MM/YYYY HH24:MI') AS fecha_emision,
                t.nombres || ' ' || t.apellidos AS tutor,
                t.dni,
                p.nombre AS paciente,
                l.costo_consulta,
                l.total_insumos,
                l.total_general,
                l.metodo_pago,
                l.estado
            FROM liquidaciones l
            JOIN citas c ON l.id_cita = c.id_cita
            JOIN pacientes p ON c.id_paciente = p.id_paciente
            JOIN tutores t ON l.id_tutor = t.id_tutor
            WHERE l.id_liquidacion = :1
        `;
        const sqlDet = `
            SELECT id_detalle, concepto, tipo_item, cantidad, precio_unitario, subtotal
            FROM detalle_liquidacion
            WHERE id_liquidacion = :1
            ORDER BY id_detalle ASC
        `;
        const [cabRes, detRes] = await Promise.all([
            connection.execute(sqlCab, [Number(id)], { outFormat: oracledb.OUT_FORMAT_OBJECT }),
            connection.execute(sqlDet, [Number(id)], { outFormat: oracledb.OUT_FORMAT_OBJECT })
        ]);

        if (cabRes.rows.length === 0) {
            return res.status(404).json({ error: 'Liquidación no encontrada.' });
        }

        res.status(200).json({
            cabecera: cabRes.rows[0],
            items: detRes.rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al obtener el detalle de la liquidación.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = {
    listarCitasPendientes,
    generarLiquidacion,
    listarLiquidaciones,
    obtenerDetalle
};
