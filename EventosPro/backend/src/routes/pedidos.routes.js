
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const conectarOdoo = require('../config/odoo');
const sincronizarPedidoOdoo = require('../odoo-pedidos');


async function sincronizarClienteOdoo(cliente, conexion) {

    // Si ya tiene un ID de Odoo, reutilizarlo
    if (cliente.odoo_partner_id) {
        return cliente.odoo_partner_id;
    }

    // Buscar contactos con el mismo correo
    const contactos = await conectarOdoo(
        'res.partner',
        'search_read',
        {
            domain: [['email', '=', cliente.correo]],
            fields: ['id', 'name', 'email', 'phone'],
            limit: 20
        }
    );

    const nombreCompleto =
        `${cliente.nombre} ${cliente.apellido}`.trim();

    const normalizar = texto =>
        String(texto || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase();

    let partnerId;

    if (contactos.length > 0) {

        // Buscar coincidencia por correo y nombre
        const coincidencias = contactos.filter(contacto =>
            normalizar(contacto.name) === normalizar(nombreCompleto)
        );

        if (coincidencias.length !== 1) {
            throw new Error(
                'El correo ya existe en Odoo, pero no se pudo identificar un contacto único.'
            );
        }

        partnerId = coincidencias[0].id;

    } else {

        // Crear contacto si el correo no existe
        const nuevoContacto = await conectarOdoo(
            'res.partner',
            'create',
            {
                vals_list: [{
                    name: nombreCompleto,
                    email: cliente.correo,
                    phone: cliente.telefono || false
                }]
            }
        );

        partnerId = Array.isArray(nuevoContacto)
            ? nuevoContacto[0]
            : nuevoContacto;
    }

    if (!Number.isInteger(Number(partnerId)) || Number(partnerId) <= 0) {
        throw new Error('Odoo no devolvió un ID de contacto válido.');
    }

    // Guardar la relación en MySQL
    await conexion.query(
        `UPDATE clientes
         SET odoo_partner_id = ?
         WHERE id = ?`,
        [partnerId, cliente.id]
    );

    return Number(partnerId);
}


// Registrar un pedido
router.post('/pedidos', async (req, res) => {
    const {
        nombre,
        apellido,
        correo,
        telefono,
        direccion,
        tipo_evento,
        fecha_evento,
        ubicacion,
        numero_invitados,
        modalidad_pago,
        items
    } = req.body;

    // Validar datos obligatorios
    if (
        !nombre || !apellido || !correo ||
        !telefono || !tipo_evento || !fecha_evento ||
        !ubicacion || !modalidad_pago ||
        !Array.isArray(items) || items.length === 0
    ) {
        return res.status(400).json({
            mensaje: 'Completa todos los datos obligatorios.'
        });
    }

    if (!['total', 'anticipo'].includes(modalidad_pago)) {
        return res.status(400).json({
            mensaje: 'La modalidad de pago no es válida.'
        });
    }

    if (
    numero_invitados !== undefined &&
    numero_invitados !== null &&
    numero_invitados !== '' &&
    (!Number.isInteger(Number(numero_invitados)) ||
        Number(numero_invitados) < 1))
    {
        return res.status(400).json({
            mensaje: 'El número de invitados no es válido.'
        });
    }

    const conexion = await db.getConnection();

    try {
        await conexion.beginTransaction();

        // Buscar al cliente por correo
        const [clientes] = await conexion.query(
             `SELECT id, nombre, apellido, correo, telefono, odoo_partner_id
              FROM clientes
              WHERE correo = ?
              LIMIT 1`,
              [correo]
            );

        let clienteId;
        let clienteOdoo;

        if (clientes.length > 0) {
             clienteId = clientes[0].id;
             clienteOdoo = clientes[0];
            } else {
            const [nuevoCliente] = await conexion.query(
                `INSERT INTO clientes
                (nombre, apellido, correo, telefono, direccion)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    nombre,
                    apellido,
                    correo,
                    telefono,
                    direccion || null
                ]
            );

            clienteId = nuevoCliente.insertId;
            clienteOdoo = {
                id: clienteId,
                 nombre,
                 apellido,
                 correo,
                 telefono,
                 odoo_partner_id: null
                };
        }

        // Consultar precios directamente desde MySQL
        // No utilizamos los precios enviados por el navegador
        let total = 0;
        const detalles = [];

        for (const item of items) {
            const id = Number(item.id);
            const cantidad = Number(item.cantidad);

            if (
                !Number.isInteger(id) || id <= 0 ||
                !Number.isInteger(cantidad) || cantidad <= 0 ||
                cantidad > 100
            ) {
                throw new Error('Un producto o cantidad no es válido.');
            }

            let resultado;
            let servicioId = null;
            let paqueteId = null;

            if (item.tipo === 'servicio') {
                [resultado] = await conexion.query(
                    `SELECT id, nombre, precio
                     FROM servicios
                     WHERE id = ? AND disponible = TRUE`,
                    [id]
                );

                servicioId = id;

            } else if (item.tipo === 'paquete') {
                [resultado] = await conexion.query(
                    `SELECT id, nombre, precio
                     FROM paquetes
                     WHERE id = ? AND disponible = TRUE`,
                    [id]
                );

                paqueteId = id;

            } else {
                throw new Error('Tipo de producto no válido.');
            }

            if (resultado.length === 0) {
                throw new Error('Uno de los productos ya no está disponible.');
            }

            const precio = Number(resultado[0].precio);
            const subtotal = precio * cantidad;

            total += subtotal;

            detalles.push({
                servicioId,
                paqueteId,
                cantidad,
                precio,
                subtotal
            });
        }

        total = Number(total.toFixed(2));

        // Calcular el monto que debe cubrir inicialmente
        const anticipoRequerido = modalidad_pago === 'total'
            ? total
            : Number((total * 0.50).toFixed(2));

        // Crear el pedido
        const [pedido] = await conexion.query(
            `INSERT INTO pedidos (
                cliente_id,
                modalidad_pago,
                total,
                anticipo_requerido,
                total_pagado,
                saldo_pendiente,
                tipo_evento,
                fecha_evento,
                ubicacion,
                numero_invitados
            ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
            [
                clienteId,
                modalidad_pago,
                total,
                anticipoRequerido,
                total,
                tipo_evento,
                fecha_evento,
                ubicacion,
                numero_invitados || null
            ]
        );

        const pedidoId = pedido.insertId;

        // Guardar los productos del pedido
        for (const detalle of detalles) {
            await conexion.query(
                `INSERT INTO pedido_detalles (
                    pedido_id,
                    servicio_id,
                    paquete_id,
                    cantidad,
                    precio_unitario,
                    subtotal
                ) VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    pedidoId,
                    detalle.servicioId,
                    detalle.paqueteId,
                    detalle.cantidad,
                    detalle.precio,
                    detalle.subtotal
                ]
            );
        }

        await conexion.commit();
        
        // Sincronizar cliente y cotización con Odoo
        let idOdoo = null;
        let idCotizacion = null;
        let sincronizacion = 'pendiente';
        
        try {
                // Primero sincronizar al cliente
            idOdoo = await sincronizarClienteOdoo(
                clienteOdoo,
                conexion
                );
              // Después crear la cotización
              idCotizacion = await sincronizarPedidoOdoo(
                pedidoId,
                 conexion
                 );
                 sincronizacion = 'completada';
                
                } catch (error) {
                        console.error(
                                    `Pedido ${pedidoId} guardado, pero falló la sincronización con Odoo:`,
                                     error.message
                                     );
                                    }
        res.status(201).json({
                mensaje: 'Pedido registrado correctamente.',
                sincronizacion_odoo: sincronizacion,
                odoo_partner_id: idOdoo,
                odoo_sale_order_id: idCotizacion,
                pedido: {
                id: pedidoId,
                total,
                modalidad_pago,
                pago_inicial: anticipoRequerido,
                saldo_pendiente: total,
                estado: 'pendiente',
                estado_pago: 'pendiente'
            }
        });

    } catch (error) {
        await conexion.rollback();

        console.error('Error al registrar pedido:', error);

        res.status(400).json({
            mensaje: error.message || 'No se pudo registrar el pedido.'
        });

    } finally {
        conexion.release();
    }
});

module.exports = router;
