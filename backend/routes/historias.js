const express = require('express');
const router = express.Router();
const historiasController = require('../controllers/historiasController');

router.post('/', historiasController.crearHistoria);
router.get('/cita/:id_cita', historiasController.obtenerHistoriaPorCita);
router.get('/paciente/:id_paciente', historiasController.obtenerHistoriasPorPaciente);

module.exports = router;