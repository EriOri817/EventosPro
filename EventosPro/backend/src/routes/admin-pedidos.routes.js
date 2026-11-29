
const express = require('express');
const db = require('../config/db');
const verificarAdmin = require('../middleware/auth');

const router = express.Router();

// CONSULTAR TODOS LOS PEDIDOS
router.get('/admin/pedidos', verificarAdmin, async (req, res) => {
    try {
        const [pedidos] = await db.query(`
            SELECT
                p.id,
                p.fecha_pedido,
                p.tipo_evento,
                DATE_FORMAT(p.fecha_evento, '%Y-%m-%d') AS fecha_evento,
                p.ubicacion,
                p.numero_invitados,
                p.modalidad_pago,
                p.total,
                p.anticipo_requerido,
                p.total_pagado,
                p.saldo_pendiente,
                p.estado,
                p.estado_pago,
                c.nombre AS cliente_nombre,
                c.apellido AS cliente_apellido,
                c.correo AS cliente_correo,
                c.telefono AS cliente_telefono
            FROM pedidos p
            INNER JOIN clientes c ON p.cliente_id = c.id
            ORDER BY p.fecha_pedido DESC
        `);

        res.json(pedidos);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            mensaje: 'Error al consultar los pedidos.'
        });
    }
});

module.exports = router;
