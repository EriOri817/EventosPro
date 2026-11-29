
const db = require('./config/db');
const conectarOdoo = require('./config/odoo');

let sincronizacionEnCurso = false;

async function sincronizarEstados() {
    if (sincronizacionEnCurso) return;

    sincronizacionEnCurso = true;

    try {
        // Buscar pedidos vinculados con Odoo
        const [pedidos] = await db.query(`
            SELECT id, odoo_sale_order_id, estado
            FROM pedidos
            WHERE odoo_sale_order_id IS NOT NULL
              AND estado IN ('pendiente', 'confirmado')
        `);

        if (pedidos.length === 0) return;

        const idsOdoo = pedidos.map(
            pedido => pedido.odoo_sale_order_id
        );

        // Consultar los estados actuales en Odoo
        const cotizaciones = await conectarOdoo(
            'sale.order',
            'search_read',
            {
                domain: [['id', 'in', idsOdoo]],
                fields: ['id', 'state'],
                limit: idsOdoo.length
            }
        );

        // Actualizar los estados en MySQL
        for (const cotizacion of cotizaciones) {
            let nuevoEstado = null;

            if (
                cotizacion.state === 'draft' ||
                cotizacion.state === 'sent'
            ) {
                nuevoEstado = 'pendiente';
            } else if (cotizacion.state === 'sale') {
                nuevoEstado = 'confirmado';
            } else if (cotizacion.state === 'cancel') {
                nuevoEstado = 'cancelado';
            }

            if (nuevoEstado) {
                await db.query(
                    `UPDATE pedidos
                     SET estado = ?
                     WHERE odoo_sale_order_id = ?
                       AND estado <> ?`,
                    [
                        nuevoEstado,
                        cotizacion.id,
                        nuevoEstado
                    ]
                );
            }
        }

        console.log(
            `Sincronización completada: ${pedidos.length} pedidos revisados.`
        );

    } catch (error) {
        console.error(
            'Error al sincronizar estados con Odoo:',
            error.message
        );
    } finally {
        sincronizacionEnCurso = false;
    }
}

module.exports = sincronizarEstados;
