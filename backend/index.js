const express = require('express');
const cors = require('cors');
const database = require('./config/database');
const morgan = require('morgan');
const logger = require('./config/logger');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

app.use(morgan('combined', {
    skip: (req) => req.method === 'OPTIONS',
    stream: { write: (message) => logger.info(message.trim()) }
}));

app.disable('x-powered-by');
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'");
    next();
});

app.use(cors());
app.use(express.json());

const tutoresRoutes = require('./routes/tutores');
const pacientesRoutes = require('./routes/pacientes');
const usuariosRoutes = require('./routes/usuarios');
const rolesRoutes = require('./routes/roles');
const dashboardRoutes = require('./routes/dashboard');
const citasRoutes = require('./routes/cita');
const consultoriosRoutes = require('./routes/consultorios');
const tiposCitaRoutes = require('./routes/tiposCita');
const historiasRoutes = require('./routes/historias');
const inventarioRoutes = require('./routes/inventario');
const liquidacionesRoutes = require('./routes/liquidaciones');

app.use('/api/tutores', tutoresRoutes);
app.use('/api/pacientes', pacientesRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/roles', rolesRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/citas', citasRoutes);
app.use('/api/tipos-cita', tiposCitaRoutes);
app.use('/api/consultorios', consultoriosRoutes);
app.use('/api/historias', historiasRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/liquidaciones', liquidacionesRoutes);

app.get('/api/test', (req, res) => {
    res.json({ mensaje: 'API de PATAFORMA funcionando correctamente' });
});

async function startup() {
    try {
        console.log('Iniciando aplicacion...');
        await database.initialize();

        app.listen(port, () => {
            console.log(`Servidor Node.js escuchando en el puerto ${port}`);
        });
    } catch (err) {
        console.error('Error catastrofico al iniciar la aplicacion:', err);
        process.exit(1);
    }
}

startup();
