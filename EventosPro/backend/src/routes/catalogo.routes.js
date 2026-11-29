
const express = require('express');
const router = express.Router();
const db = require('../config/db');

// Consultar todos los servicios
router.get('/servicios', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM servicios WHERE disponible = TRUE'
        );

        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            mensaje: 'Error al consultar los servicios'
        });
    }
});

// Consultar todos los paquetes
router.get('/paquetes', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM paquetes WHERE disponible = TRUE'
        );

        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            mensaje: 'Error al consultar los paquetes'
        });
    }
});

// Consultar categorías de eventos
router.get('/categorias', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT * FROM categorias_evento'
        );

        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            mensaje: 'Error al consultar las categorías'
        });
    }
});

module.exports = router;
