const express = require('express');
const router = express.Router();
const citaController = require('../controllers/citaController');

router.get('/', citaController.obtenerCitas);
router.post('/', citaController.crearCita);
router.put('/:id/estado', citaController.actualizarEstadoCita);

module.exports = router;