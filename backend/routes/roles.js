const express = require('express');
const router = express.Router();
const rolesController = require('../controllers/rolesController');

// Ruta GET para listar roles (Endpoint: /api/roles)
router.get('/', rolesController.obtenerRoles);

module.exports = router;