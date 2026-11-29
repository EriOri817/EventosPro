
const conectarOdoo = require('./config/odoo');

async function sincronizarPedidoOdoo(pedidoId, conexion) {

    // Buscar pedido y cliente
    const [pedidos] = await conexion.query(
        `SELECT
            p.id,
            p.total,
            p.odoo_sale_order_id,
            c.odoo_partner_id
         FROM pedidos p
         INNER JOIN clientes c ON p.cliente_id = c.id
         WHERE p.id = ?`,
        [pedidoId]
    );

    if (pedidos.length === 0) {
        throw new Error('El pedido no existe.');
    }

    const pedido = pedidos[0];

    // Evitar cotizaciones duplicadas
    if (pedido.odoo_sale_order_id) {
        return pedido.odoo_sale_order_id;
    }

    if (!pedido.odoo_partner_id) {
        throw new Error('El cliente no está vinculado con Odoo.');
    }

    // Consultar productos
    const [detalles] = await conexion.query(
        `SELECT
            pd.cantidad,
            pd.precio_unitario,
            COALESCE(s.nombre, pa.nombre) AS producto,
            COALESCE(s.odoo_product_id, pa.odoo_product_id)
                AS producto_odoo_id
         FROM pedido_detalles pd
         LEFT JOIN servicios s ON pd.servicio_id = s.id
         LEFT JOIN paquetes pa ON pd.paquete_id = pa.id
         WHERE pd.pedido_id = ?`,
        [pedidoId]
    );

    if (detalles.length === 0) {
        throw new Error('El pedido no tiene productos.');
    }

    // Preparar líneas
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

    // Buscar cotización existente
    const existentes = await conectarOdoo(
        'sale.order',
        'search_read',
        {
            domain: [['client_order_ref', '=', referencia]],
            fields: ['id', 'name'],
            limit: 2
        }
    );

    if (existentes.length > 1) {
        throw new Error('Hay cotizaciones duplicadas.');
    }

    let cotizacionId;

    if (existentes.length === 1) {
        cotizacionId = existentes[0].id;

    } else {

        // Crear cotización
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
        throw new Error('ID de cotización no válido.');
    }

    // Verificar cotización
    const cotizaciones = await conectarOdoo(
        'sale.order',
        'search_read',
        {
            domain: [['id', '=', Number(cotizacionId)]],
            fields: ['id', 'name', 'state', 'amount_total'],
            limit: 1
        }
    );

    if (cotizaciones.length !== 1) {
        throw new Error('No se pudo verificar la cotización.');
    }

    const cotizacion = cotizaciones[0];

    // Guardar ID en MySQL
    await conexion.query(
        `UPDATE pedidos
         SET odoo_sale_order_id = ?
         WHERE id = ?`,
        [cotizacionId, pedidoId]
    );

    console.log(
        `Pedido ${pedidoId} sincronizado con ${cotizacion.name}.`
    );

    return Number(cotizacionId);
}

module.exports = sincronizarPedidoOdoo;
