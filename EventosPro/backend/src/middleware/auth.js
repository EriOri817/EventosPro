
const jwt = require('jsonwebtoken');

function verificarAdmin(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
            mensaje: 'No autorizado. Inicia sesión.'
        });
    }

    const token = authHeader.split(' ')[1];

    try {
        const usuario = jwt.verify(token, process.env.JWT_SECRET);

        if (usuario.rol !== 'admin') {
            return res.status(403).json({
                mensaje: 'No tienes permisos de administrador.'
            });
        }

        req.usuario = usuario;
        next();

    } catch (error) {
        return res.status(401).json({
            mensaje: 'Sesión inválida o expirada.'
        });
    }
}

module.exports = verificarAdmin;
