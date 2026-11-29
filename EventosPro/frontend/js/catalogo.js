
const API = 'http://localhost:3000/api';

// Productos disponibles
let productos = [];

// Recuperar carrito guardado en el navegador
let carrito = JSON.parse(localStorage.getItem('eventosProCarrito')) || [];

// Formatear precios en pesos mexicanos
function formatoPrecio(precio) {
    return Number(precio).toLocaleString('es-MX', {
        style: 'currency',
        currency: 'MXN'
    });
}

// Guardar carrito
function guardarCarrito() {
    localStorage.setItem('eventosProCarrito', JSON.stringify(carrito));
}

// Cargar categorías
async function cargarCategorias() {
    try {
        const respuesta = await fetch(`${API}/categorias`);

        if (!respuesta.ok) throw new Error('Error al consultar categorías');

        const categorias = await respuesta.json();

        document.getElementById('categorias').innerHTML =
            categorias.map(categoria => `
                <span class="categoria">
                    ${categoria.nombre}
                </span>
            `).join('');

    } catch (error) {
        console.error(error);
        document.getElementById('categorias').textContent =
            'No se pudieron cargar las categorías.';
    }
}

// Cargar servicios
async function cargarServicios() {
    try {
        const respuesta = await fetch(`${API}/servicios`);

        if (!respuesta.ok) throw new Error('Error al consultar servicios');

        const servicios = await respuesta.json();

        servicios.forEach(servicio => {
            productos.push({
                clave: `servicio-${servicio.id}`,
                nombre: servicio.nombre,
                precio: Number(servicio.precio),
                tipo: 'Servicio'
            });
        });

        document.getElementById('lista-servicios').innerHTML =
            servicios.map(servicio => `
                <div class="col-md-4">
                    <div class="tarjeta">
                        <h4>${servicio.nombre}</h4>
                        <p>${servicio.descripcion || ''}</p>
                        <p class="precio">
                            ${formatoPrecio(servicio.precio)}
                        </p>

                        <button class="btn-agregar"
                            data-clave="servicio-${servicio.id}">
                            🛒 Agregar al carrito
                        </button>
                    </div>
                </div>
            `).join('');

    } catch (error) {
        console.error(error);
        document.getElementById('lista-servicios').textContent =
            'No se pudieron cargar los servicios.';
    }
}

// Cargar paquetes
async function cargarPaquetes() {
    try {
        const respuesta = await fetch(`${API}/paquetes`);

        if (!respuesta.ok) throw new Error('Error al consultar paquetes');

        const paquetes = await respuesta.json();

        paquetes.forEach(paquete => {
            productos.push({
                clave: `paquete-${paquete.id}`,
                nombre: paquete.nombre,
                precio: Number(paquete.precio),
                tipo: 'Paquete'
            });
        });

        document.getElementById('lista-paquetes').innerHTML =
            paquetes.map(paquete => `
                <div class="col-md-4">
                    <div class="tarjeta">
                        <h4>${paquete.nombre}</h4>
                        <p>${paquete.descripcion || ''}</p>
                        <p class="precio">
                            ${formatoPrecio(paquete.precio)}
                        </p>

                        <button class="btn-agregar"
                            data-clave="paquete-${paquete.id}">
                            🛒 Agregar al carrito
                        </button>
                    </div>
                </div>
            `).join('');

    } catch (error) {
        console.error(error);
        document.getElementById('lista-paquetes').textContent =
            'No se pudieron cargar los paquetes.';
    }
}

// Agregar producto al carrito
function agregarAlCarrito(clave) {
    const producto = productos.find(p => p.clave === clave);

    if (!producto) return;

    const existente = carrito.find(p => p.clave === clave);

    if (existente) {
        existente.cantidad++;
    } else {
        carrito.push({
            ...producto,
            cantidad: 1
        });
    }

    guardarCarrito();
    actualizarCarrito();
}

// Detectar clics en los botones de agregar
document.addEventListener('click', function(evento) {
    const boton = evento.target.closest('.btn-agregar');

    if (boton) {
        agregarAlCarrito(boton.dataset.clave);
    }
});

// Cambiar cantidad o eliminar productos
document.getElementById('contenido-carrito').addEventListener(
    'click',
    function(evento) {
        const boton = evento.target.closest('button[data-accion]');

        if (!boton) return;

        const clave = boton.dataset.clave;
        const accion = boton.dataset.accion;

        const producto = carrito.find(p => p.clave === clave);

        if (!producto) return;

        if (accion === 'sumar') {
            producto.cantidad++;
        }

        if (accion === 'restar') {
            producto.cantidad--;

            if (producto.cantidad <= 0) {
                carrito = carrito.filter(p => p.clave !== clave);
            }
        }

        if (accion === 'eliminar') {
            carrito = carrito.filter(p => p.clave !== clave);
        }

        guardarCarrito();
        actualizarCarrito();
    }
);

// Mostrar contenido del carrito
function actualizarCarrito() {
    const contenido = document.getElementById('contenido-carrito');

    const contador = carrito.reduce(
        (total, producto) => total + producto.cantidad, 0
    );

    const total = carrito.reduce(
        (suma, producto) =>
            suma + producto.precio * producto.cantidad, 0
    );

    document.getElementById('contador-carrito').textContent = contador;
    document.getElementById('total-carrito').textContent =
        formatoPrecio(total);

    if (carrito.length === 0) {
        contenido.innerHTML = `
            <p class="text-center text-muted">
                Tu carrito está vacío. ¡Agrega algo que te guste!
            </p>
        `;
        return;
    }

    contenido.innerHTML = carrito.map(producto => `
        <div class="item-carrito">
            <div class="row align-items-center">

                <div class="col-md-5">
                    <strong>${producto.nombre}</strong>
                    <br>
                    <small class="text-muted">${producto.tipo}</small>
                </div>

                <div class="col-md-3 cantidad-carrito">
                    <button data-accion="restar"
                        data-clave="${producto.clave}">−</button>

                    <span class="mx-2">${producto.cantidad}</span>

                    <button data-accion="sumar"
                        data-clave="${producto.clave}">+</button>
                </div>

                <div class="col-md-3">
                    <strong>
                        ${formatoPrecio(producto.precio * producto.cantidad)}
                    </strong>
                </div>

                <div class="col-md-1">
                    <button class="btn-eliminar"
                        data-accion="eliminar"
                        data-clave="${producto.clave}">
                        ✕
                    </button>
                </div>

            </div>
        </div>
    `).join('');
}

// Iniciar página
async function iniciarCatalogo() {
    await Promise.all([
        cargarCategorias(),
        cargarServicios(),
        cargarPaquetes()
    ]);

    actualizarCarrito();
}

iniciarCatalogo();


// Abrir formulario de compra
document.getElementById('btn-continuar-compra')
    .addEventListener('click', function() {

        if (carrito.length === 0) {
            alert('Tu carrito está vacío.');
            return;
        }

        const modalCarrito = bootstrap.Modal.getInstance(
            document.getElementById('modalCarrito')
        );

        modalCarrito.hide();

        const modalCompra = new bootstrap.Modal(
            document.getElementById('modalCompra')
        );

        modalCompra.show();
        actualizarResumenPago();
    });

// Actualizar resumen según modalidad de pago

function actualizarResumenPago() {
    const total = carrito.reduce(
        (suma, producto) =>
            suma + producto.precio * producto.cantidad, 0
    );

    const modalidad = document.querySelector(
        '#modalCompra input[name="modalidad_pago"]:checked'
    ).value;

    const pagoInicial = modalidad === 'anticipo'
        ? total * 0.50
        : total;

    const saldo = total - pagoInicial;

    document.getElementById('resumen-pago').innerHTML = `
        <strong>Total del pedido:</strong>
        ${formatoPrecio(total)}
        <br>

        <strong>Pago inicial:</strong>
        ${formatoPrecio(pagoInicial)}
        <br>

        <strong>Saldo posterior:</strong>
        ${formatoPrecio(saldo)}
    `;
}


document.querySelectorAll('input[name="modalidad_pago"]')
    .forEach(radio => {
        radio.addEventListener('change', actualizarResumenPago);
    });

// Enviar pedido al backend
document.getElementById('formulario-compra')
    .addEventListener('submit', async function(evento) {

        evento.preventDefault();

        const boton = document.getElementById('btn-confirmar-pedido');
        const mensaje = document.getElementById('mensaje-compra');

        boton.disabled = true;
        boton.textContent = 'Registrando pedido...';
        mensaje.innerHTML = '';

        const datos = new FormData(this);

        const items = carrito.map(producto => {
            const [tipo, id] = producto.clave.split('-');

            return {
                tipo: tipo,
                id: Number(id),
                cantidad: producto.cantidad
            };
        });

        const pedido = {
            nombre: datos.get('nombre'),
            apellido: datos.get('apellido'),
            correo: datos.get('correo'),
            telefono: datos.get('telefono'),
            direccion: datos.get('direccion'),
            tipo_evento: datos.get('tipo_evento'),
            fecha_evento: datos.get('fecha_evento'),
            ubicacion: datos.get('ubicacion'),
            numero_invitados: datos.get('numero_invitados')
                ? Number(datos.get('numero_invitados'))
                : null,
            modalidad_pago: datos.get('modalidad_pago'),
            items: items
        };

        try {
            const respuesta = await fetch(`${API}/pedidos`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(pedido)
            });

            const resultado = await respuesta.json();

            if (!respuesta.ok) {
                throw new Error(resultado.mensaje);
            }

            mensaje.innerHTML = `
                <div class="alert alert-success">
                    <h5>¡Pedido registrado correctamente!</h5>
                    <p>Número de pedido: <strong>#${resultado.pedido.id}</strong></p>
                    <p>Total: ${formatoPrecio(resultado.pedido.total)}</p>
                    <p>Pago inicial: ${formatoPrecio(resultado.pedido.pago_inicial)}</p>
                    <p>Saldo pendiente: ${formatoPrecio(resultado.pedido.saldo_pendiente)}</p>
                    <p>Estado: Pendiente de pago.</p>
                    <strong>Este registro todavía no representa un cobro.</strong>
                </div>
            `;

            carrito = [];
            guardarCarrito();
            actualizarCarrito();

            this.reset();

            boton.textContent = 'Pedido registrado';
            
        } catch (error) {
            mensaje.innerHTML = `
                <div class="alert alert-danger">
                    ${error.message}
                </div>
            `;

            boton.disabled = false;
            boton.textContent = 'Registrar pedido';
        }
    });
