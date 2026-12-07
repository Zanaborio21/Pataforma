const express = require('express');
const router = express.Router();
const tutoresController = require('../controllers/tutoresController');
const { verificarToken } = require('../middlewares/authMiddleware');

// Ruta GET para listar tutores (Endpoint: /api/tutores)
router.get('/', verificarToken, tutoresController.obtenerTutores);

// Ruta POST para crear un nuevo tutor
router.post('/', verificarToken, tutoresController.crearTutor);

//ruta PUT para actualizar un tutor existente
router.put('/:id', verificarToken, tutoresController.actualizarTutor);

module.exports = router;