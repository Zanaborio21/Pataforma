const express = require('express');
const router = express.Router();
const inventarioController = require('../controllers/inventarioController');
const { verificarToken } = require('../middlewares/authMiddleware');

router.get('/insumos', verificarToken, inventarioController.listarInsumos);
router.post('/insumos', verificarToken, inventarioController.crearInsumo);
router.get('/lotes', verificarToken, inventarioController.listarLotes);
router.post('/lotes', verificarToken, inventarioController.registrarLote);
router.post('/descuento-fifo', verificarToken, inventarioController.descontarFifo);
router.get('/alertas', verificarToken, inventarioController.listarAlertas);

module.exports = router;
