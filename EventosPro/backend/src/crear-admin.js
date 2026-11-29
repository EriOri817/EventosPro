const path = require('path');
require('dotenv').config({
    path: path.resolve(__dirname, '../../.env')
});

const bcrypt = require('bcryptjs');
const readline = require('readline/promises');
const { stdin, stdout } = require('process');
const db = require('./config/db');

async function crearAdministrador() {
    const rl = readline.createInterface({ input: stdin, output: stdout });

    try {
        const correo = 'alphaaguilar65@gmail.com';

        const [existente] = await db.query(
            'SELECT id FROM usuarios WHERE correo = ?',
            [correo]
        );

        if (existente.length > 0) {
            console.log('Ya existe una cuenta con ese correo.');
            return;
        }

        const password = await rl.question('Escribe una contraseña exclusiva para Eventos Pro: ');
        const confirmacion = await rl.question('Confirma la contraseña: ');

        if (password.length < 8) {
            console.log('La contraseña debe tener al menos 8 caracteres.');
            return;
        }

        if (password !== confirmacion) {
            console.log('Las contraseñas no coinciden.');
            return;
        }

        const passwordHash = await bcrypt.hash(password, 10);

        await db.query(
            `INSERT INTO usuarios (nombre, correo, password_hash, rol)
             VALUES (?, ?, ?, ?)`,
            ['Administrador', correo, passwordHash, 'admin']
        );

        console.log('¡Administrador registrado correctamente!');
        console.log('Correo:', correo);

    } catch (error) {
        console.error('Error:', error.message);
    } finally {
        rl.close();
        await db.end();
    }
}

crearAdministrador();