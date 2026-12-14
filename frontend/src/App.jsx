
import { Routes, Route, Navigate } from 'react-router-dom';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Agreements from './pages/Agreements';
import Activity from './pages/Activity';
import Admin from './pages/Admin';
import NotFound from './pages/NotFound';

import AppLayout from './layouts/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import AgreementDetails from './pages/AgreementDetails';

import {
  ProjectsContracts,
  CreateProject,
  Proposals,
  Messages,
  Disputes,
  Wallet,
  Profile
} from './pages/WorkspacePages';

export default function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />

      {/* Protected application routes */}
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/app/agreements/:id" element={<AgreementDetails />} />
        
        <Route
          path="/app"
          element={<Navigate to="/app/dashboard" replace />}
        />

        <Route
          path="/app/agreements/:id"
          element={<AgreementDetails />}
        />

        <Route path="/app/dashboard" element={<Dashboard />} />

        {/* Projects and contracts marketplace */}
        <Route path="/app/projects" element={<ProjectsContracts />} />
        <Route path="/app/projects/new" element={<CreateProject />} />

        {/* User's own agreements */}
        <Route path="/app/my-agreements" element={<Agreements />} />

        {/* Backward compatibility */}
        <Route
          path="/app/agreements"
          element={<Navigate to="/app/my-agreements" replace />}
        />

        <Route path="/app/proposals" element={<Proposals />} />
        <Route path="/app/messages" element={<Messages />} />
        <Route path="/app/disputes" element={<Disputes />} />
        <Route path="/app/wallet" element={<Wallet />} />
        <Route path="/app/profile" element={<Profile />} />
        <Route path="/app/activity" element={<Activity />} />
      </Route>

      {/* Admin routes */}
      <Route
        element={
          <ProtectedRoute admin>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/admin" element={<Admin />} />
      </Route>

      {/* Not found */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
