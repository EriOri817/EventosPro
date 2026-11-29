
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Comprobar que la API puede consultar MySQL
router.get('/prueba', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM prueba_conexion'
        );

        res.json({
            mensaje: 'Conexión con MySQL exitosa',
            datos: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            mensaje: 'Error al consultar MySQL'
        });
    }
});

module.exports = router;
