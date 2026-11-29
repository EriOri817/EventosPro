
async function conectarOdoo(
    modelo = 'res.users',
    metodo = 'context_get',
    parametros = {}
) {
    const respuesta = await fetch(
        `${process.env.ODOO_URL}/json/2/${modelo}/${metodo}`,
        {
            method: 'POST',
            headers: {
                'Authorization': `bearer ${process.env.ODOO_API_KEY}`,
                'Content-Type': 'application/json',
                'X-Odoo-Database': process.env.ODOO_DB,
                'User-Agent': 'EventosPro/1.0'
            },
            body: JSON.stringify(parametros)
        }
    );

    const texto = await respuesta.text();

    let datos;
    try {
        datos = texto ? JSON.parse(texto) : {};
    } catch {
        datos = { message: texto };
    }

    if (!respuesta.ok) {
        throw new Error(
            datos.message || `Error de Odoo: ${respuesta.status}`
        );
    }

    return datos;
}

module.exports = conectarOdoo;
