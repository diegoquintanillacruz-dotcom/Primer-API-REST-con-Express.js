// Ruta de nuestra API donde corre el servidor de Node.js
const API_URL = 'http://localhost:3000/api';
let resultadosInterval = null;

/* =========================================
   LÓGICA DE LOGIN Y REGISTRO (index.html)
   ========================================= */

// Esta función sirve para intercambiar las vistas de Login y Registro sin recargar la página
function toggleForms() {
    // Obtenemos los elementos de los formularios por su ID
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    // Si el login está activo, lo ocultamos y mostramos el registro
    if (loginForm.classList.contains('active-form')) {
        loginForm.classList.remove('active-form');
        loginForm.style.display = 'none';
        registerForm.classList.add('active-form');
        registerForm.style.display = 'block';
    } else {
        // Si el registro está activo, hacemos lo contrario
        registerForm.classList.remove('active-form');
        registerForm.style.display = 'none';
        loginForm.classList.add('active-form');
        loginForm.style.display = 'block';
    }
}

// Función para mostrar el campo de código especial si el usuario es del comité electoral
function toggleSecretCode() {
    // Leemos el rol seleccionado en el menú desplegable
    const rol = document.getElementById('regRol').value;
    const secretGroup = document.getElementById('secretCodeGroup');
    
    // Si selecciona "comite", mostramos el input del código institucional y lo hacemos obligatorio
    if (rol === 'comite') {
        secretGroup.classList.remove('hidden');
        document.getElementById('regSecretCode').required = true;
    } else {
        // Si es votante, volvemos a ocultar el campo y le quitamos la obligación de llenarlo
        secretGroup.classList.add('hidden');
        document.getElementById('regSecretCode').required = false;
    }
}

// Controlamos cuando el usuario intenta iniciar sesión
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        // Evitamos que el formulario recargue la página (comportamiento por defecto del navegador)
        e.preventDefault();
        
        // Jalamos los valores que el usuario escribió en las cajas de texto
        const carnet = document.getElementById('loginCarnet').value;
        const password = document.getElementById('loginPassword').value;

        try {
            // Mandamos los datos al endpoint de login mediante una petición POST
            const response = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ carnet, password }) // Convertimos los datos a texto JSON
            });
            const data = await response.json();

            // Si el servidor nos dice que todo está bien
            if (response.ok) {
                // Guardamos el token de seguridad y los datos del usuario en la memoria del navegador
                localStorage.setItem('token', data.token);
                localStorage.setItem('usuario', JSON.stringify(data.usuario));
                // Lo mandamos directo al dashboard
                window.location.href = 'dashboard.html';
            } else {
                // Si el servidor devuelve un error, mostramos el mensaje que nos mandó
                alert(data.mensaje || 'Error al iniciar sesión');
            }
        } catch (error) {
            console.error('Error:', error);
            // Alerta por si el servidor de Node está apagado
            alert("Asegúrate de que el backend esté corriendo.");
        }
    });
}

// Controlamos el registro de nuevos usuarios
const registerForm = document.getElementById('registerForm');
if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        // Evitamos que se recargue la página al dar clic en Registrarse
        e.preventDefault();
        
        // Creamos un objeto de Javascript con todos los campos del formulario
        const newUser = {
            nombre: document.getElementById('regNombre').value,
            carnet: document.getElementById('regCarnet').value,
            password: document.getElementById('regPassword').value,
            rol_sistema: document.getElementById('regRol').value,
            codigo_secreto: document.getElementById('regSecretCode').value
        };

        try {
            // Enviamos los datos del nuevo usuario al backend usando POST
            const response = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newUser)
            });
            const data = await response.json();

            // Si el backend lo registra con éxito en la base de datos
            if (response.ok) {
                alert('Registro exitoso. Ya puedes iniciar sesión.');
                // Regresamos automáticamente a la vista de login
                toggleForms();
            } else {
                // Mostramos el error si el carnet ya existe o el código del comité está mal
                alert(data.mensaje || 'Error en el registro');
            }
        } catch (error) {
            console.error('Error:', error);
        }
    });
}


/* =========================================
   LÓGICA DEL DASHBOARD (dashboard.html)
   ========================================= */

// Función clave para proteger el dashboard y validar quién entró
async function checkDashboardAuth() {
    // Intentamos recuperar la sesión guardada en el LocalStorage
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('usuario');

    // Si no hay token o datos de usuario, lo sacamos al login inmediatamente
    if (!token || !userStr) {
        window.location.href = 'index.html';
        return;
    }

    // Convertimos el texto del usuario guardado de vuelta a un objeto de JS
    const usuario = JSON.parse(userStr);
    
    // Personalizamos el dashboard con el nombre y el rol del usuario
    document.getElementById('userNameDisplay').innerText = `Hola, ${usuario.nombre}`;
    document.getElementById('userRoleBadge').innerText = usuario.rol_sistema.toUpperCase();

    // Control de acceso: Si el rol es 'comite', habilitamos la sección para crear planillas
    if (usuario.rol_sistema === 'comite') {
        document.getElementById('comiteSection').classList.remove('hidden');
        document.getElementById('votingSection').classList.add('hidden');
        await cargarPanelComite();
        return;
    }

    const estado = await consultarEstadoVotacion();
    if (!estado || !estado.votacion_abierta) {
        mostrarVotacionCerrada();
        return;
    }

    // Comprobamos si el usuario ya votó para no dejarlo votar dos veces
    if (usuario.voto_realizado) {
        // Ocultamos las planillas y mostramos el aviso de agradecimiento
        document.getElementById('votingSection').classList.add('hidden');
        document.getElementById('votedAlert').classList.remove('hidden');
    } else {
        // Si no ha votado, cargamos la lista de planillas activas desde la base de datos
        cargarPlanillas();
    }
}

// Función para cerrar la sesión actual
function logout() {
    if (resultadosInterval) {
        clearInterval(resultadosInterval);
        resultadosInterval = null;
    }
    // Limpiamos los datos del navegador para que no queden rastros de la sesión
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    // Redirigimos al inicio
    window.location.href = 'index.html';
}

// Función asíncrona para consultar y renderizar las planillas electorales
async function consultarEstadoVotacion() {
    try {
        const response = await fetch(`${API_URL}/votacion/estado`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.mensaje || 'No fue posible consultar el estado.');
        return data;
    } catch (error) {
        console.error('Error al consultar el estado de votacion:', error);
        return null;
    }
}

function mostrarVotacionCerrada() {
    document.getElementById('votingSection').classList.add('hidden');
    document.getElementById('votedAlert').classList.add('hidden');
    document.getElementById('votingClosedAlert').classList.remove('hidden');
}

async function cargarPanelComite() {
    const estado = await consultarEstadoVotacion();
    if (estado) {
        actualizarControlComite(estado.votacion_abierta);
    } else {
        document.getElementById('votingStatusText').innerText = 'No fue posible consultar el estado actual.';
    }

    await cargarResultados();

    if (!resultadosInterval) {
        resultadosInterval = setInterval(cargarResultados, 5000);
    }
}

function actualizarControlComite(votacionAbierta) {
    const statusText = document.getElementById('votingStatusText');
    const button = document.getElementById('toggleVotingButton');

    statusText.innerText = votacionAbierta
        ? 'Estado actual: las votaciones estan abiertas.'
        : 'Estado actual: las votaciones estan cerradas.';

    button.dataset.abierta = votacionAbierta;
    button.disabled = false;
    button.innerText = votacionAbierta ? 'Cerrar votaciones' : 'Reanudar votaciones';
    button.classList.toggle('btn-danger', votacionAbierta);
    button.classList.toggle('btn-secondary', !votacionAbierta);
}

async function cambiarEstadoVotacion() {
    const button = document.getElementById('toggleVotingButton');
    const nuevoEstado = button.dataset.abierta !== 'true';
    button.disabled = true;

    try {
        const response = await fetch(`${API_URL}/votacion/estado`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ votacion_abierta: nuevoEstado })
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.mensaje || 'No fue posible cambiar el estado.');

        actualizarControlComite(data.votacion_abierta);
        alert(data.mensaje);
    } catch (error) {
        console.error('Error al cambiar el estado de votacion:', error);
        alert(error.message || 'No fue posible cambiar el estado de la votacion.');
        button.disabled = false;
    }
}

async function cargarResultados() {
    const summary = document.getElementById('resultsSummary');
    const container = document.getElementById('resultsContainer');
    if (!summary || !container) return;

    try {
        const response = await fetch(`${API_URL}/resultados`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const data = await response.json();

        if (!response.ok) throw new Error(data.mensaje || 'No fue posible cargar los resultados.');

        summary.innerText = `Total de votos registrados: ${data.total_votos}`;
        container.innerHTML = '';

        if (data.resultados.length === 0) {
            container.innerHTML = '<p>Aun no hay planillas registradas.</p>';
            return;
        }

        data.resultados.forEach((resultado) => {
            const porcentaje = Math.max(0, Math.min(100, Number(resultado.porcentaje)));
            container.innerHTML += `
                <article class="result-card">
                    <div class="result-header">
                        <strong>${escaparHTML(resultado.nombre_planilla)}</strong>
                        <span>${resultado.votos} voto(s) - ${porcentaje}%</span>
                    </div>
                    <div class="result-bar"><div class="result-bar-fill" style="width: ${porcentaje}%"></div></div>
                </article>
            `;
        });
    } catch (error) {
        console.error('Error al cargar resultados:', error);
        summary.innerText = 'No fue posible cargar los resultados en este momento.';
        container.innerHTML = '';
    }
}

function escaparHTML(texto) {
    const elemento = document.createElement('div');
    elemento.innerText = texto;
    return elemento.innerHTML;
}

async function cargarPlanillas() {
    try {
        // Solicitamos las planillas al backend mandando el token JWT en las cabeceras de autorización
        const response = await fetch(`${API_URL}/planillas`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        const planillas = await response.json();
        
        const container = document.getElementById('planillasContainer');
        if (!response.ok) {
            container.innerHTML = '<p>No fue posible cargar las planillas.</p>';
            return;
        }

        if (planillas.length === 0) {
            container.innerHTML = '<p>Aun no hay planillas registradas para votar.</p>';
            return;
        }
        container.innerHTML = ''; // Vaciamos el contenedor para evitar duplicados

        // Generamos dinámicamente las tarjetas HTML para cada planilla recibida de la base de datos
        planillas.forEach(p => {
            container.innerHTML += `
                <div class="planilla-card">
                    <h4>${escaparHTML(p.nombre_planilla)}</h4>
                    <ul>
                        <li><strong>Presidente:</strong> ${escaparHTML(p.nombre_presidente)}</li>
                        <li><strong>Vicepresidente:</strong> ${escaparHTML(p.nombre_vicepresidente)}</li>
                        <li><strong>Secretario:</strong> ${escaparHTML(p.nombre_secretario)}</li>
                        <li><strong>Tesorero:</strong> ${escaparHTML(p.nombre_tesorero)}</li>
                    </ul>
                    <button onclick="votar(${p.id_planilla})" class="btn btn-primary">Votar por esta planilla</button>
                </div>
            `;
        });
    } catch (error) {
        // Si ocurre un fallo en la red, avisamos en pantalla
        document.getElementById('planillasContainer').innerHTML = '<p>Error al cargar las planillas.</p>';
    }
}

// Función para procesar y registrar el voto del estudiante
async function votar(id_planilla) {
    // Pedimos confirmación al usuario antes de registrar algo tan importante
    if (!confirm('¿Estás seguro de tu voto? Recuerda que el voto es único e inalterable.')) return;

    try {
        // Mandamos la solicitud de voto con el ID de la planilla elegida y el Token de autorización
        const response = await fetch(`${API_URL}/votos`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ id_planilla_FK: id_planilla })
        });
        
        const data = await response.json();

        // Si la base de datos procesa y valida la transacción de votación con éxito
        if (response.ok) {
            alert('¡Voto registrado con éxito!');
            
            // Actualizamos la información local del usuario para reflejar que ya votó
            const user = JSON.parse(localStorage.getItem('usuario'));
            user.voto_realizado = true; // Seteamos la bandera en verdadero
            localStorage.setItem('usuario', JSON.stringify(user));

            // Modificamos el DOM al instante para bloquear la sección de votaciones
            document.getElementById('votingSection').classList.add('hidden');
            document.getElementById('votedAlert').classList.remove('hidden');
        } else {
            // Error en caso de que intente votar dos veces o la sesión expire
            if (data.votacion_abierta === false) {
                mostrarVotacionCerrada();
                return;
            }
            alert(data.mensaje || 'Error al procesar el voto');
        }
    } catch (error) {
        console.error('Error:', error);
    }
}

// Controlamos el envío del formulario para registrar planillas (Exclusivo de Comité)
const planillaForm = document.getElementById('planillaForm');
if (planillaForm) {
    planillaForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Empaquetamos la información de los candidatos de la planilla
        const nuevaPlanilla = {
            nombre_planilla: document.getElementById('pNombre').value,
            nombre_presidente: document.getElementById('pPresidente').value,
            nombre_vicepresidente: document.getElementById('pVice').value,
            nombre_secretario: document.getElementById('pSecretario').value,
            nombre_tesorero: document.getElementById('pTesorero').value
        };

        try {
            // Mandamos la planilla al servidor con autorización de comité
            const response = await fetch(`${API_URL}/planillas`, {
                method: 'POST',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify(nuevaPlanilla)
            });

            if (response.ok) {
                alert('Planilla registrada exitosamente.');
                planillaForm.reset(); // Limpiamos las cajas de texto del formulario
                cargarResultados();
            } else {
                const data = await response.json();
                alert(data.mensaje || 'Error al crear planilla');
            }
        } catch (error) {
            console.error('Error:', error);
        }
    });
}

// Función encargada de ocultar y mostrar el texto de los inputs de contraseña
function togglePasswordVisibility(inputId, buttonElement) {
    const input = document.getElementById(inputId);
    if (!input) return;

    // Evaluamos el tipo de campo actual: si es password lo pasamos a text, y viceversa
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';

    // Intercambiamos el icono SVG en pantalla según el estado del campo
    if (isPassword) {
        // Icono de Ojo Tachado (Ocultar)
        buttonElement.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
            </svg>
        `;
    } else {
        // Icono de Ojo Abierto (Mostrar)
        buttonElement.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
            </svg>
        `;
    }
}
