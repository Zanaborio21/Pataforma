import { Navigate, Outlet } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

const RutaProtegida = ({ rolesPermitidos }) => {
  const { user } = useContext(AuthContext);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (rolesPermitidos) {
    const rolesDelUsuario = user.roles ? user.roles.split(',').map(r => r.trim()) : [];
    
    const tieneAcceso = rolesPermitidos.some(rol => rolesDelUsuario.includes(rol));

    if (!tieneAcceso) {
      return <Navigate to="/" replace />;
    }
  }

  return <Outlet />;
};

export default RutaProtegida;