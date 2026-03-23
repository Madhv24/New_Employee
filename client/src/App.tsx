import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminDashboard from './pages/admin/AdminDashboard';
import EmployeeDashboard from './pages/employee/EmployeeDashboard';
import { getAuth } from './lib/auth';

export default function App() {
  const auth = getAuth();
  return (
    <Routes>
      <Route path="/" element={<Navigate to={auth ? `/${auth.user.role}` : '/login'} />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/employee" element={<EmployeeDashboard />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}


