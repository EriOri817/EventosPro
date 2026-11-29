
USE eventos_pro;

-- 1. Usuarios del sistema
CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    correo VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('admin', 'cliente') DEFAULT 'cliente',
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Clientes
CREATE TABLE IF NOT EXISTS clientes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    correo VARCHAR(120) NOT NULL UNIQUE,
    telefono VARCHAR(20),
    direccion VARCHAR(200),
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Categorías de eventos
CREATE TABLE IF NOT EXISTS categorias_evento (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL,
    descripcion TEXT
);

-- 4. Servicios
CREATE TABLE IF NOT EXISTS servicios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL,
    disponible BOOLEAN DEFAULT TRUE
);

-- 5. Paquetes
CREATE TABLE IF NOT EXISTS paquetes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL,
    disponible BOOLEAN DEFAULT TRUE
);

-- 6. Servicios incluidos en paquetes
CREATE TABLE IF NOT EXISTS paquete_servicios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    paquete_id INT NOT NULL,
    servicio_id INT NOT NULL,
    FOREIGN KEY (paquete_id) REFERENCES paquetes(id),
    FOREIGN KEY (servicio_id) REFERENCES servicios(id),
    UNIQUE (paquete_id, servicio_id)
);

-- 7. Eventos solicitados
CREATE TABLE IF NOT EXISTS eventos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cliente_id INT NOT NULL,
    categoria_id INT NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    fecha_evento DATE NOT NULL,
    ubicacion VARCHAR(200),
    numero_invitados INT,
    descripcion TEXT,
    estado ENUM('pendiente', 'confirmado', 'cancelado', 'finalizado')
        DEFAULT 'pendiente',
    FOREIGN KEY (cliente_id) REFERENCES clientes(id),
    FOREIGN KEY (categoria_id) REFERENCES categorias_evento(id)
);

-- 8. Cotizaciones
CREATE TABLE IF NOT EXISTS cotizaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cliente_id INT NOT NULL,
    evento_id INT,
    fecha_cotizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    vigencia DATE,
    total DECIMAL(10,2) DEFAULT 0,
    estado ENUM('pendiente', 'enviada', 'aceptada', 'rechazada')
        DEFAULT 'pendiente',
    FOREIGN KEY (cliente_id) REFERENCES clientes(id),
    FOREIGN KEY (evento_id) REFERENCES eventos(id)
);

-- 9. Detalles de cotizaciones
CREATE TABLE IF NOT EXISTS cotizacion_detalles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cotizacion_id INT NOT NULL,
    servicio_id INT,
    paquete_id INT,
    cantidad INT NOT NULL DEFAULT 1,
    precio_unitario DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (cotizacion_id) REFERENCES cotizaciones(id),
    FOREIGN KEY (servicio_id) REFERENCES servicios(id),
    FOREIGN KEY (paquete_id) REFERENCES paquetes(id),
    CHECK (
        (servicio_id IS NOT NULL AND paquete_id IS NULL)
        OR
        (servicio_id IS NULL AND paquete_id IS NOT NULL)
    )
);
