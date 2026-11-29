
const path = require('path');

require('dotenv').config({
    path: path.resolve(__dirname, '../../.env')
});

const db = require('./config/db');
const conectarOdoo = require('./config/odoo');

const pedidoId = 2;

async function sincronizarPedido() {
    try {
        console.log(`Buscando pedido #${pedidoId}...`);

        // Consultar pedido y cliente
        const [pedidos] = await db.query(
            `SELECT
                p.id,
                p.total,
                p.odoo_sale_order_id,
                c.odoo_partner_id,
                c.nombre,
                c.apellido,
                c.correo
             FROM pedidos p
             INNER JOIN clientes c ON p.cliente_id = c.id
             WHERE p.id = ?`,
            [pedidoId]
        );

        if (pedidos.length === 0) {
            throw new Error('El pedido no existe en MySQL.');
        }

        const pedido = pedidos[0];

        if (pedido.odoo_sale_order_id) {
            console.log(
                `Este pedido ya está vinculado a Odoo: ${pedido.odoo_sale_order_id}`
            );
            return;
        }

        if (!pedido.odoo_partner_id) {
            throw new Error('El cliente no tiene contacto vinculado en Odoo.');
        }

        // Buscar productos del pedido
        const [detalles] = await db.query(
            `SELECT
                pd.cantidad,
                pd.precio_unitario,
                COALESCE(s.nombre, pa.nombre) AS producto,
                COALESCE(s.odoo_product_id, pa.odoo_product_id) AS producto_odoo_id
             FROM pedido_detalles pd
             LEFT JOIN servicios s ON pd.servicio_id = s.id
             LEFT JOIN paquetes pa ON pd.paquete_id = pa.id
             WHERE pd.pedido_id = ?`,
            [pedidoId]
        );

        if (detalles.length === 0) {
            throw new Error('El pedido no tiene productos.');
        }

        // Preparar las líneas de venta
        const lineas = detalles.map(detalle => {
            if (!detalle.producto_odoo_id) {
                throw new Error(
                    `El producto ${detalle.producto} no está sincronizado.`
                );
            }

            return [
                0,
                0,
                {
                    product_id: detalle.producto_odoo_id,
                    name: detalle.producto,
                    product_uom_qty: Number(detalle.cantidad),
                    price_unit: Number(detalle.precio_unitario)
                }
            ];
        });

        const referencia = `EventosPro-Pedido-${pedidoId}`;

        // Buscar si ya existe una cotización con esta referencia
        const existentes = await conectarOdoo(
            'sale.order',
            'search_read',
            {
                domain: [['client_order_ref', '=', referencia]],
                fields: ['id', 'name', 'state', 'amount_total'],
                limit: 2
            }
        );

        if (existentes.length > 1) {
            throw new Error('Hay cotizaciones duplicadas para este pedido.');
        }

        let cotizacionId;
        let nombreCotizacion;

        if (existentes.length === 1) {
            cotizacionId = existentes[0].id;
            nombreCotizacion = existentes[0].name;

        } else {
            console.log('Creando cotización en Odoo...');

            const creada = await conectarOdoo(
                'sale.order',
                'create',
                {
                    vals_list: [{
                        partner_id: pedido.odoo_partner_id,
                        client_order_ref: referencia,
                        order_line: lineas
                    }]
                }
            );

            cotizacionId = Array.isArray(creada)
                ? creada[0]
                : creada;
        }

        if (!Number.isInteger(Number(cotizacionId)) ||
            Number(cotizacionId) <= 0) {
            throw new Error('Odoo no devolvió un ID de cotización válido.');
        }

        // Consultar la cotización creada
        const cotizaciones = await conectarOdoo(
            'sale.order',
            'search_read',
            {
                domain: [['id', '=', Number(cotizacionId)]],
                fields: [
                    'id',
                    'name',
                    'state',
                    'amount_total',
                    'partner_id',
                    'client_order_ref'
                ],
                limit: 1
            }
        );

        if (cotizaciones.length !== 1) {
            throw new Error('No se pudo verificar la cotización en Odoo.');
        }

        const cotizacion = cotizaciones[0];

        // Guardar la relación en MySQL
        await db.query(
            `UPDATE pedidos
             SET odoo_sale_order_id = ?
             WHERE id = ?`,
            [cotizacionId, pedidoId]
        );

        console.log('¡Cotización sincronizada correctamente!');
        console.log('Pedido Eventos Pro:', pedidoId);
        console.log('ID cotización Odoo:', cotizacion.id);
        console.log('Número de cotización:', cotizacion.name);
        console.log('Estado:', cotizacion.state);
        console.log('Total Odoo:', cotizacion.amount_total);

    } catch (error) {
        console.error('Error al sincronizar pedido:', error.message);

    } finally {
        await db.end();
    }
}

sincronizarPedido();
