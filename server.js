// =========================================================================
// 1. IMPORTACIÓN DE MÓDULOS Y DEPENDENCIAS
// =========================================================================

// Importamos Express, el framework de Node.js que simplifica la creación de rutas, peticiones y servidores HTTP
const express = require('express');

// Importamos CORS (Cross-Origin Resource Sharing), un módulo de seguridad que permite 
// que aplicaciones de otros dominios o puertos (como tu Frontend) hagan peticiones a esta API
const cors = require('cors');

// =========================================================================
// 2. CONFIGURACIÓN E INICIALIZACIÓN DE LA APP
// =========================================================================

// Inicializamos la aplicación de Express para poder configurar las rutas y middlewares
const app = express();

// Definimos el puerto de red en el que correrá este servidor (puerto 3000)
const PORT = 3000;

// =========================================================================
// 3. MIDDLEWARES (Funciones intermedias de procesamiento)
// =========================================================================

// Habilita el acceso cruzado para que el frontend local (por ejemplo, desde Live Server) pueda conectarse a este backend
app.use(cors()); 

// Middleware que analiza de forma automática el cuerpo (body) de las peticiones en formato JSON
// y lo convierte en un objeto JS fácil de leer mediante 'req.body'
app.use(express.json()); 

// =========================================================================
// 4. SISTEMA DE RUTAS (ENDPOINTS)
// =========================================================================

// Importamos el enrutador modular que contiene las rutas de login, registro y validación del comité
const authRoutes = require('./routes/authRoutes');

// Montamos las rutas de autenticación bajo el prefijo '/api'.
// Esto significa que para acceder a ellas el frontend usará URLs como: http://localhost:3000/api/login
app.use('/api', authRoutes);

// =========================================================================
// 5. RUTA DE DIAGNÓSTICO (RUTA BASE)
// =========================================================================

// Creamos un endpoint básico en la raíz del servidor ('/') para verificar de forma rápida que la API funciona
app.get('/', (req, res) => {
    // Responde con un mensaje de texto plano indicando que todo está en orden
    res.send('API REST del Sistema de Votaciones Escolares está lista y respondiendo.');
});

// =========================================================================
// 6. ENCENDIDO Y ESCUCHA DEL SERVIDOR
// =========================================================================

// Ponemos a escuchar al servidor en el puerto 3000 para que empiece a recibir solicitudes HTTP
app.listen(PORT, () => {
    // Imprime en la consola del sistema el enlace de acceso directo al servidor local
    console.log(`Servidor de votaciones corriendo perfectamente en http://localhost:${PORT}`);
});