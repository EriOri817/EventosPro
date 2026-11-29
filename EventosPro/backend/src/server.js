
const express = require('express');
const cors = require('cors');
const path = require('path');

// Cargar las variables del .env principal
require('dotenv').config({
    path: path.resolve(__dirname, '../../.env')
});

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.get('/api/odoo/prueba', async (req, res) => {
    try {
        const datos = await conectarOdoo();

        res.json({
            mensaje: '¡Conexión con Odoo exitosa!',
            datos
        });

    } catch (error) {
        console.error('Error Odoo:', error.message);

        res.status(500).json({
            mensaje: 'No se pudo conectar con Odoo.',
            error: error.message
        });
    }
});

app.get('/api/odoo/contactos', async (req, res) => {
    try {
        const correo = req.query.correo;

        if (!correo) {
            return res.status(400).json({
                mensaje: 'Debes proporcionar un correo.'
            });
        }

        const contactos = await conectarOdoo(
            'res.partner',
            'search_read',
            {
                domain: [['email', '=', correo]],
                fields: ['id', 'name', 'email', 'phone'],
                limit: 5
            }
        );

        res.json({
            mensaje: 'Consulta de contactos exitosa.',
            total: contactos.length,
            contactos
        });

    } catch (error) {
        console.error('Error al consultar contactos:', error.message);

        res.status(500).json({
            mensaje: 'No se pudieron consultar los contactos.',
            error: error.message
        });
    }
});

app.post('/api/odoo/contactos/prueba', async (req, res) => {
    try {
        const contacto = await conectarOdoo(
            'res.partner',
            'create',
            {
                vals_list: [{
                    name: 'Alpha Moreno',
                    email: 'alphaaguilar65@gmail.com'
                }]
            }
        );

        res.json({
            mensaje: 'Contacto creado correctamente en Odoo.',
            id_odoo: contacto
        });

    } catch (error) {
        console.error('Error al crear contacto:', error.message);

        res.status(500).json({
            mensaje: 'No se pudo crear el contacto.',
            error: error.message
        });
    }
});

app.use(express.static(path.resolve(__dirname, '../../frontend')));

// Ruta de prueba
app.get('/', (req, res) => {
    res.json({
        proyecto: 'Eventos Pro',
        mensaje: 'Servidor funcionando correctamente'
    });
});

// Rutas de la API
app.use('/api', require('./routes/catalogo.routes'));
app.use('/api', require('./routes/pedidos.routes'));
app.use('/api', require('./routes/admin.routes'));
app.use('/api', require('./routes/admin-pedidos.routes'));
const conectarOdoo = require('./config/odoo');

// Iniciar servidor
const PORT = process.env.PORT || 3000;

// Sincronización automática de estados con Odoo
const sincronizarEstados = require('./sincronizar-estados');

// Primera sincronización al iniciar el servidor
sincronizarEstados();

// Repetir la sincronización cada 30 segundos
setInterval(() => {
    sincronizarEstados();
}, 30000);

app.listen(PORT, () => {
    console.log(`Eventos Pro funcionando en http://localhost:${PORT}`);
});
