const express = require('express');
const router = express.Router();
const liquidacionesController = require('../controllers/liquidacionesController');
const { verificarToken } = require('../middlewares/authMiddleware');

router.get('/pendientes', verificarToken, liquidacionesController.listarCitasPendientes);
router.get('/', verificarToken, liquidacionesController.listarLiquidaciones);
router.get('/:id', verificarToken, liquidacionesController.obtenerDetalle);
router.post('/', verificarToken, liquidacionesController.generarLiquidacion);

module.exports = router;
