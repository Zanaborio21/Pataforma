const oracledb = require('oracledb');

async function listarInsumos(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const sql = `
            SELECT
                i.id_insumo,
                i.nombre,
                i.categoria,
                i.unidad_medida,
                i.precio_unitario,
                i.stock_minimo,
                NVL(SUM(CASE WHEN l.fecha_vencimiento >= TRUNC(SYSDATE) THEN l.cantidad_disponible ELSE 0 END), 0) AS stock_disponible,
                TO_CHAR(MIN(CASE WHEN l.cantidad_disponible > 0 AND l.fecha_vencimiento >= TRUNC(SYSDATE) THEN l.fecha_vencimiento END), 'YYYY-MM-DD') AS proximo_vencimiento
            FROM insumos_clinicos i
            LEFT JOIN lotes_inventario l ON i.id_insumo = l.id_insumo
            WHERE i.estado = 1
            GROUP BY i.id_insumo, i.nombre, i.categoria, i.unidad_medida, i.precio_unitario, i.stock_minimo
            ORDER BY i.nombre ASC
        `;
        const result = await connection.execute(sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al listar insumos clínicos.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function crearInsumo(req, res) {
    let connection;
    try {
        const { nombre, categoria, unidad_medida, precio_unitario, stock_minimo } = req.body;
        connection = await oracledb.getConnection();
        const sql = `
            INSERT INTO insumos_clinicos (nombre, categoria, unidad_medida, precio_unitario, stock_minimo)
            VALUES (:1, :2, :3, :4, :5)
        `;
        await connection.execute(
            sql,
            [nombre, categoria, unidad_medida, Number(precio_unitario), Number(stock_minimo || 5)],
            { autoCommit: true }
        );
        res.status(201).json({ mensaje: 'Insumo clínico registrado correctamente.' });
    } catch (error) {
        console.error(error);
        if (error.errorNum === 1) {
            return res.status(400).json({ error: 'Ya existe un insumo con ese nombre.' });
        }
        res.status(500).json({ error: 'Error al registrar el insumo.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function listarLotes(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const sql = `
            SELECT
                l.id_lote,
                l.id_insumo,
                i.nombre AS insumo,
                i.unidad_medida,
                l.codigo_lote,
                l.cantidad_inicial,
                l.cantidad_disponible,
                TO_CHAR(l.fecha_ingreso, 'DD/MM/YYYY') AS fecha_ingreso,
                TO_CHAR(l.fecha_vencimiento, 'YYYY-MM-DD') AS fecha_vencimiento,
                TRUNC(l.fecha_vencimiento) - TRUNC(SYSDATE) AS dias_restantes,
                CASE
                    WHEN TRUNC(l.fecha_vencimiento) < TRUNC(SYSDATE) THEN 'Vencido'
                    WHEN TRUNC(l.fecha_vencimiento) - TRUNC(SYSDATE) <= 30 THEN 'Por vencer'
                    ELSE 'Vigente'
                END AS estado_lote
            FROM lotes_inventario l
            JOIN insumos_clinicos i ON l.id_insumo = i.id_insumo
            ORDER BY l.fecha_vencimiento ASC, l.id_lote ASC
        `;
        const result = await connection.execute(sql, [], { outFormat: oracledb.OUT_FORMAT_OBJECT });
        res.status(200).json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al listar lotes de inventario.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function registrarLote(req, res) {
    let connection;
    try {
        const { id_insumo, codigo_lote, cantidad_inicial, fecha_vencimiento } = req.body;
        const cantidad = Number(cantidad_inicial);
        connection = await oracledb.getConnection();

        const sqlLote = `
            INSERT INTO lotes_inventario (id_insumo, codigo_lote, cantidad_inicial, cantidad_disponible, fecha_vencimiento)
            VALUES (:1, :2, :3, :4, TO_DATE(:5, 'YYYY-MM-DD'))
            RETURNING id_lote INTO :6
        `;
        const resultLote = await connection.execute(
            sqlLote,
            [
                Number(id_insumo),
                codigo_lote,
                cantidad,
                cantidad,
                fecha_vencimiento,
                { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
            ],
            { autoCommit: false }
        );

        const idLoteGenerado = resultLote.outBinds[0][0];

        const sqlMov = `
            INSERT INTO movimientos_inventario (id_lote, id_insumo, tipo_movimiento, cantidad, observacion)
            VALUES (:1, :2, 'ENTRADA', :3, :4)
        `;
        await connection.execute(
            sqlMov,
            [idLoteGenerado, Number(id_insumo), cantidad, 'Ingreso de lote ' + codigo_lote],
            { autoCommit: false }
        );

        await connection.commit();
        res.status(201).json({ mensaje: 'Lote registrado correctamente.', id_lote: idLoteGenerado });
    } catch (error) {
        if (connection) {
            try { await connection.rollback(); } catch (e) { console.error(e); }
        }
        console.error(error);
        if (error.errorNum === 1) {
            return res.status(400).json({ error: 'El código de lote ya existe.' });
        }
        res.status(500).json({ error: 'Error al registrar el lote.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function descontarFifo(req, res) {
    let connection;
    try {
        const { id_insumo, cantidad, id_cita, observacion } = req.body;
        let restante = Number(cantidad);
        if (!id_insumo || restante <= 0) {
            return res.status(400).json({ error: 'Insumo y cantidad válida son requeridos.' });
        }

        connection = await oracledb.getConnection();

        const sqlLotes = `
            SELECT id_lote, codigo_lote, cantidad_disponible
            FROM lotes_inventario
            WHERE id_insumo = :1
              AND cantidad_disponible > 0
              AND TRUNC(fecha_vencimiento) >= TRUNC(SYSDATE)
            ORDER BY fecha_vencimiento ASC, id_lote ASC
            FOR UPDATE
        `;
        const lotesResult = await connection.execute(sqlLotes, [Number(id_insumo)], { outFormat: oracledb.OUT_FORMAT_OBJECT });

        const stockTotal = lotesResult.rows.reduce((acc, row) => acc + Number(row.CANTIDAD_DISPONIBLE), 0);
        if (stockTotal < restante) {
            await connection.rollback();
            return res.status(400).json({ error: `Stock vigente insuficiente. Disponible: ${stockTotal}` });
        }

        const lotesAfectados = [];
        for (const lote of lotesResult.rows) {
            if (restante <= 0) break;
            const disponible = Number(lote.CANTIDAD_DISPONIBLE);
            const descontar = Math.min(disponible, restante);

            await connection.execute(
                `UPDATE lotes_inventario SET cantidad_disponible = cantidad_disponible - :1 WHERE id_lote = :2`,
                [descontar, lote.ID_LOTE],
                { autoCommit: false }
            );

            await connection.execute(
                `INSERT INTO movimientos_inventario (id_lote, id_insumo, id_cita, tipo_movimiento, cantidad, observacion)
                 VALUES (:1, :2, :3, 'SALIDA', :4, :5)`,
                [
                    lote.ID_LOTE,
                    Number(id_insumo),
                    id_cita ? Number(id_cita) : null,
                    descontar,
                    observacion || 'Descuento automático FIFO'
                ],
                { autoCommit: false }
            );

            lotesAfectados.push({ codigo_lote: lote.CODIGO_LOTE, cantidad_descontada: descontar });
            restante -= descontar;
        }

        await connection.commit();
        res.status(200).json({ mensaje: 'Descuento FIFO ejecutado correctamente.', lotes_afectados: lotesAfectados });
    } catch (error) {
        if (connection) {
            try { await connection.rollback(); } catch (e) { console.error(e); }
        }
        console.error(error);
        res.status(500).json({ error: 'Error al ejecutar el descuento FIFO.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

async function listarAlertas(req, res) {
    let connection;
    try {
        connection = await oracledb.getConnection();
        const sqlCaducidad = `
            SELECT
                l.id_lote,
                i.nombre AS insumo,
                l.codigo_lote,
                l.cantidad_disponible,
                TO_CHAR(l.fecha_vencimiento, 'DD/MM/YYYY') AS fecha_vencimiento,
                TRUNC(l.fecha_vencimiento) - TRUNC(SYSDATE) AS dias_restantes
            FROM lotes_inventario l
            JOIN insumos_clinicos i ON l.id_insumo = i.id_insumo
            WHERE l.cantidad_disponible > 0
              AND TRUNC(l.fecha_vencimiento) <= TRUNC(SYSDATE) + 30
            ORDER BY l.fecha_vencimiento ASC
        `;
        const sqlStock = `
            SELECT
                i.id_insumo,
                i.nombre AS insumo,
                i.stock_minimo,
                NVL(SUM(CASE WHEN l.fecha_vencimiento >= TRUNC(SYSDATE) THEN l.cantidad_disponible ELSE 0 END), 0) AS stock_disponible
            FROM insumos_clinicos i
            LEFT JOIN lotes_inventario l ON i.id_insumo = l.id_insumo
            WHERE i.estado = 1
            GROUP BY i.id_insumo, i.nombre, i.stock_minimo
            HAVING NVL(SUM(CASE WHEN l.fecha_vencimiento >= TRUNC(SYSDATE) THEN l.cantidad_disponible ELSE 0 END), 0) <= i.stock_minimo
        `;
        const [caducidad, stockCritico] = await Promise.all([
            connection.execute(sqlCaducidad, [], { outFormat: oracledb.OUT_FORMAT_OBJECT }),
            connection.execute(sqlStock, [], { outFormat: oracledb.OUT_FORMAT_OBJECT })
        ]);
        res.status(200).json({
            lotes_por_vencer: caducidad.rows,
            stock_critico: stockCritico.rows
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al consultar alertas de inventario.' });
    } finally {
        if (connection) {
            try { await connection.close(); } catch (err) { console.error(err); }
        }
    }
}

module.exports = {
    listarInsumos,
    crearInsumo,
    listarLotes,
    registrarLote,
    descontarFifo,
    listarAlertas
};
