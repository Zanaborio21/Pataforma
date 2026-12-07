const express = require('express');
const router = express.Router();
const usuariosController = require('../controllers/usuariosController');
const { verificarToken } = require('../middlewares/authMiddleware');

// Ruta GET para listar usuarios (Endpoint: /api/usuarios)
router.get('/', verificarToken, usuariosController.obtenerUsuarios);

// Ruta POST para crear un nuevo usuario
router.post('/', verificarToken, usuariosController.crearUsuario);
// Ruta POST para login de usuario
router.post('/login', usuariosController.loginUsuario);
// Ruta PUT para actualizar el perfil del usuario
router.put('/perfil/', verificarToken, usuariosController.actualizarPerfil);
router.put('/:id/roles', verificarToken, usuariosController.actualizarRoles);
router.put('/:id', verificarToken, usuariosController.actualizarUsuarioAdmin);
router.put('/:id/estado', verificarToken, usuariosController.cambiarEstadoUsuario);

module.exports = router;