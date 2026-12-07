const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/DashboardController');
const { verificarToken } = require('../middlewares/authMiddleware');

router.get('/stats', verificarToken, dashboardController.obtenerEstadisticas);

module.exports = router;