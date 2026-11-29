
const API = 'http://localhost:3000/api';

let token = sessionStorage.getItem('tokenAdmin');

// Elementos HTML
const seccionLogin = document.getElementById('seccion-login');
const panelAdmin = document.getElementById('panel-admin');
const formularioLogin = document.getElementById('form-login');
const mensajeLogin = document.getElementById('mensaje-login');

// Formatear dinero
function formatoPrecio(valor) {
    return Number(valor || 0).toLocaleString('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });
}

// Escapar texto para evitar insertar HTML de los datos
function escaparHTML(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, caracter => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[caracter]);
}

// Mostrar u ocultar pantallas
function mostrarPanel() {
    seccionLogin.classList.add('d-none');
    panelAdmin.classList.remove('d-none');
}

function mostrarLogin() {
    panelAdmin.classList.add('d-none');
    seccionLogin.classList.remove('d-none');
}

// INICIAR SESIÓN
formularioLogin.addEventListener('submit', async (e) => {
    e.preventDefault();

    const correo = document.getElementById('correo').value;
    const password = document.getElementById('password').value;

    mensajeLogin.textContent = 'Verificando acceso...';
    mensajeLogin.className = 'mt-3 text-secondary';

    try {
        const respuesta = await fetch(`${API}/admin/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ correo, password })
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.mensaje);
        }

        token = datos.token;
        sessionStorage.setItem('tokenAdmin', token);

        document.getElementById('password').value = '';

        mostrarPanel();
        await cargarPedidos();

    } catch (error) {
        mensajeLogin.textContent = error.message;
        mensajeLogin.className = 'mt-3 text-danger';
    }
});

// CARGAR PEDIDOS
async function cargarPedidos() {
    try {
        const respuesta = await fetch(`${API}/admin/pedidos`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (respuesta.status === 401 || respuesta.status === 403) {
            cerrarSesion();
            return;
        }

        if (!respuesta.ok) {
            throw new Error('No se pudieron consultar los pedidos.');
        }

        const pedidos = await respuesta.json();

        mostrarPedidos(pedidos);
        calcularEstadisticas(pedidos);

    } catch (error) {
        document.getElementById('tabla-pedidos').innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-danger">
                    ${escaparHTML(error.message)}
                </td>
            </tr>
        `;
    }
}

// MOSTRAR PEDIDOS EN TABLA
function mostrarPedidos(pedidos) {
    const tabla = document.getElementById('tabla-pedidos');

    if (pedidos.length === 0) {
        tabla.innerHTML = `
            <tr>
                <td colspan="7" class="text-center">
                    Todavía no hay pedidos registrados.
                </td>
            </tr>
        `;
        return;
    }

    tabla.innerHTML = pedidos.map(pedido => `
        <tr>
            <td>#${pedido.id}</td>
            <td>
                ${escaparHTML(pedido.cliente_nombre)}
                ${escaparHTML(pedido.cliente_apellido)}
            </td>
            <td>${escaparHTML(pedido.tipo_evento || 'Sin especificar')}</td>
            <td>${pedido.fecha_evento
                ? escaparHTML(new Date(pedido.fecha_evento + 'T00:00:00').toLocaleDateString('es-MX'))
                : 'Sin fecha'}</td>
            <td>${formatoPrecio(pedido.total)}</td>
            <td>${escaparHTML(pedido.estado)}</td>
            <td>${escaparHTML(pedido.estado_pago)}</td>
        </tr>
    `).join('');
}

// CALCULAR ESTADÍSTICAS
function calcularEstadisticas(pedidos) {
    document.getElementById('total-pedidos').textContent = pedidos.length;

    const pendientes = pedidos.filter(
        pedido => pedido.estado === 'pendiente'
    ).length;

    document.getElementById('pedidos-pendientes').textContent = pendientes;

    const ingresos = pedidos.reduce(
        (suma, pedido) => suma + Number(pedido.total_pagado || 0),
        0
    );

    document.getElementById('ingresos-registrados').textContent =
        formatoPrecio(ingresos);
}

// CERRAR SESIÓN
function cerrarSesion() {
    sessionStorage.removeItem('tokenAdmin');
    token = null;
    mostrarLogin();
}

document.getElementById('btn-cerrar-sesion')
    .addEventListener('click', cerrarSesion);

// RECUPERAR SESIÓN SI EXISTE
async function iniciarPanel() {
    if (!token) {
        mostrarLogin();
        return;
    }

    try {
        const respuesta = await fetch(`${API}/admin/verificar`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (!respuesta.ok) {
            cerrarSesion();
            return;
        }

        mostrarPanel();
        await cargarPedidos();

    } catch (error) {
        mostrarLogin();
        mensajeLogin.textContent = 'No se pudo conectar con el servidor.';
    }
}

iniciarPanel();
