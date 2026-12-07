const express = require('express');
const router = express.Router();
const pacientesController = require('../controllers/pacientesController');

// Ruta GET para listar pacientes (Endpoint: /api/pacientes)
router.get('/', pacientesController.obtenerPacientes);

// Ruta POST para crear un nuevo paciente
router.post('/', pacientesController.crearPaciente);

// Ruta PUT para actualizar un paciente existente
router.put('/:id', pacientesController.actualizarPaciente);

module.exports = router;