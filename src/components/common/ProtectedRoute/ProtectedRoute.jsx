import { Navigate, Outlet } from 'react-router-dom';

function ProtectedRoute() {
  let currentUser = null;

  try {
    const storedUser = localStorage.getItem('lifepilot_current_user');

    if (storedUser) {
      currentUser = JSON.parse(storedUser);
    }
  } catch {
    currentUser = null;
  }

  if (!currentUser || !currentUser.id) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;