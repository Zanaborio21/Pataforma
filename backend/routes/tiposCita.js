const express = require('express');
const router = express.Router();
const tiposCitaController = require('../controllers/tiposCitaController');

router.get('/', tiposCitaController.obtenerTiposCita);

module.exports = router;