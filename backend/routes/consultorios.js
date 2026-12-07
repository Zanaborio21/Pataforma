const express = require('express');
const router = express.Router();
const consultoriosController = require('../controllers/consultoriosController');

router.get('/', consultoriosController.obtenerConsultorios);

module.exports = router;