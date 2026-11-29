
const path = require('path');

require('dotenv').config({
    path: path.resolve(__dirname, '../../.env')
});

const db = require('./config/db');
const conectarOdoo = require('./config/odoo');

async function obtenerId(resultado) {
    const id = Array.isArray(resultado)
        ? resultado[0]
        : resultado;

    const numero = Number(id);

    if (!Number.isInteger(numero) || numero <= 0) {
        throw new Error('Odoo no devolvió un identificador válido.');
    }

    return numero;
}

async function sincronizarProducto(producto, tabla) {

    // Si ya está vinculado, no volver a crearlo
    if (producto.odoo_product_id) {
        console.log(`Ya sincronizado: ${producto.nombre}`);
        return;
    }

    // Buscar si el producto ya existe en Odoo
    const existentes = await conectarOdoo(
        'product.template',
        'search_read',
        {
            domain: [
                ['name', '=', producto.nombre],
                ['type', '=', 'service']
            ],
            fields: ['id', 'name', 'type'],
            limit: 2
        }
    );

    let plantillaId;

    if (existentes.length > 1) {
        throw new Error(
            `Hay productos duplicados en Odoo: ${producto.nombre}`
        );
    }

    if (existentes.length === 1) {
        plantillaId = existentes[0].id;

    } else {
        // Crear el producto como servicio
        const creado = await conectarOdoo(
            'product.template',
            'create',
            {
                vals_list: [{
                    name: producto.nombre,
                    type: 'service',
                    list_price: Number(producto.precio),
                    sale_ok: true
                }]
            }
        );

        plantillaId = await obtenerId(creado);
    }

    // Obtener el ID de la variante para utilizarla en ventas
    const variantes = await conectarOdoo(
        'product.product',
        'search_read',
        {
            domain: [
                ['product_tmpl_id', '=', plantillaId]
            ],
            fields: ['id', 'name'],
            limit: 2
        }
    );

    if (variantes.length !== 1) {
        throw new Error(
            `No se pudo identificar la variante de ${producto.nombre}`
        );
    }

    const productoOdooId = variantes[0].id;

    // Guardar el identificador en MySQL
    await db.query(
        `UPDATE ${tabla}
         SET odoo_product_id = ?
         WHERE id = ?`,
        [productoOdooId, producto.id]
    );

    console.log(
        `Sincronizado: ${producto.nombre} | Odoo ID: ${productoOdooId}`
    );
}

async function sincronizarCatalogo() {

    try {
        console.log('Iniciando sincronización del catálogo...');

        const [paquetes] = await db.query(
            `SELECT id, nombre, precio, odoo_product_id
             FROM paquetes
             WHERE disponible = TRUE`
        );

        const [servicios] = await db.query(
            `SELECT id, nombre, precio, odoo_product_id
             FROM servicios
             WHERE disponible = TRUE`
        );

        for (const paquete of paquetes) {
            await sincronizarProducto(paquete, 'paquetes');
        }

        for (const servicio of servicios) {
            await sincronizarProducto(servicio, 'servicios');
        }

        console.log('¡Catálogo sincronizado correctamente!');

    } catch (error) {
        console.error('Error al sincronizar catálogo:', error.message);

    } finally {
        await db.end();
    }
}

sincronizarCatalogo();
