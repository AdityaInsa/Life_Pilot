import { useEffect, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, Navigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { addTask } from './redux/tasksSlice';
import {
  createUserRecord,
  getCurrentUser,
  getActiveSessionId,
  isSameActiveSession
} from './services/api';

import ProtectedRoute from './components/common/ProtectedRoute/ProtectedRoute';
import Layout from './components/common/Layout/Layout';

const Welcome = lazy(() => import('./pages/Welcome/Welcome'));
const Login = lazy(() => import('./pages/Auth/Login'));
const Register = lazy(() => import('./pages/Auth/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard/Dashboard'));
const Tasks = lazy(() => import('./pages/Tasks/Tasks'));
const Vehicles = lazy(() => import('./pages/Vehicles/Vehicles'));
const DocumentsWarranties = lazy(() => import('./pages/DocumentsWarranties/DocumentsWarranties'));
const Payments = lazy(() => import('./pages/Payments/Payments'));
const Appointments = lazy(() => import('./pages/Appointments/Appointments'));
const Reminders = lazy(() => import('./pages/Reminders/Reminders'));
const NotFound = lazy(() => import('./pages/NotFound/NotFound'));

function App() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  useEffect(() => {
    document.title = 'LifePilot — Personal Life Administration';
  }, []);

  const handleEditTaskFromDashboard = (task) => {
    if (!task || !task.id) return;
    navigate(`/tasks/${task.id}/edit`);
  };

  const handleAddTask = async (newTask) => {
    const currentUser = getCurrentUser();
    if (!currentUser?.id) {
      throw new Error('Authentication required. Please log in again.');
    }
    const sessionUserId = currentUser.id;
    const sessionId = getActiveSessionId();
    const nowIso = new Date().toISOString();
    const taskWithTimestamps = {
      ...newTask,
      createdAt: newTask.createdAt || nowIso,
      completedAt: newTask.completed ? newTask.completedAt || nowIso : null
    };
    const savedTask = await createUserRecord('tasks', taskWithTimestamps, sessionUserId);
    if (isSameActiveSession(sessionUserId, sessionId)) {
      dispatch(addTask(savedTask));
    }
    return savedTask;
  };

  return (
    <Suspense fallback={<p style={{ padding: '24px' }}>Loading...</p>}>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route
              path="/dashboard"
              element={
                <Dashboard
                  onNavigate={(view) => navigate('/' + view)}
                  onEditTask={handleEditTaskFromDashboard}
                />
              }
            />

            <Route path="/tasks" element={<Tasks />} />
            <Route path="/tasks/:taskId/edit" element={<Tasks />} />

            <Route path="/vehicles" element={<Vehicles />} />
            <Route path="/vehicles/:vehicleId/edit" element={<Vehicles />} />

            <Route
              path="/documents-warranties"
              element={<DocumentsWarranties onAddTask={handleAddTask} />}
            />

            <Route path="/payments" element={<Payments />} />
            <Route path="/payments/subscriptions/:subscriptionId/edit" element={<Payments />} />

            <Route
              path="/documents"
              element={<Navigate to="/documents-warranties" replace />}
            />
            <Route
              path="/warranties"
              element={<Navigate to="/documents-warranties" replace />}
            />
            <Route path="/bills" element={<Navigate to="/payments" replace />} />
            <Route
              path="/subscriptions"
              element={<Navigate to="/payments" replace />}
            />

            <Route path="/appointments" element={<Appointments />} />
            <Route path="/appointments/:appointmentId/edit" element={<Appointments />} />
            <Route path="/reminders" element={<Reminders />} />
          </Route>
        </Route>

        <Route element={<Layout />}>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default App;
