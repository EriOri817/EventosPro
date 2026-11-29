
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const verificarAdmin = require('../middleware/auth');

const router = express.Router();

// INICIAR SESIÓN DEL ADMINISTRADOR
router.post('/admin/login', async (req, res) => {
    try {
        const { correo, password } = req.body;

        if (!correo || !password) {
            return res.status(400).json({
                mensaje: 'Ingresa tu correo y contraseña.'
            });
        }

        const [usuarios] = await db.query(
            'SELECT * FROM usuarios WHERE correo = ? AND rol = ?',
            [correo, 'admin']
        );

        if (usuarios.length === 0) {
            return res.status(401).json({
                mensaje: 'Correo o contraseña incorrectos.'
            });
        }

        const usuario = usuarios[0];

        const passwordCorrecta = await bcrypt.compare(
            password,
            usuario.password_hash
        );

        if (!passwordCorrecta) {
            return res.status(401).json({
                mensaje: 'Correo o contraseña incorrectos.'
            });
        }

        const token = jwt.sign(
            {
                id: usuario.id,
                correo: usuario.correo,
                rol: usuario.rol
            },
            process.env.JWT_SECRET,
            { expiresIn: '2h' }
        );

        res.json({
            mensaje: 'Inicio de sesión correcto.',
            token,
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                correo: usuario.correo,
                rol: usuario.rol
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            mensaje: 'Error al iniciar sesión.'
        });
    }
});

// RUTA DE PRUEBA PROTEGIDA
router.get('/admin/verificar', verificarAdmin, (req, res) => {
    res.json({
        mensaje: 'Acceso autorizado al administrador.',
        usuario: req.usuario
    });
});

module.exports = router;
