import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Layout from './Layout';

const Login = lazy(() => import('./modules/auth/Login'));
const Profile = lazy(() => import('./modules/auth/Profile'));
const Dashboard = lazy(() => import('./modules/dashboard/Dashboard'));
const StudentList = lazy(() => import('./modules/students/StudentList'));
const StudentRecord = lazy(() => import('./modules/students/StudentRecord'));
const StudentForm = lazy(() => import('./modules/students/StudentForm'));
const InteractionList = lazy(() => import('./modules/interactions/InteractionList'));
const InteractionForm = lazy(() => import('./modules/interactions/InteractionForm'));
const PlacementList = lazy(() => import('./modules/placements/PlacementList'));
const Reports = lazy(() => import('./modules/reports/Reports'));
const Settings = lazy(() => import('./modules/settings/Settings'));
const AuditLogs = lazy(() => import('./modules/settings/AuditLogs'));

function PageLoader() {
  return <div className="loading-spinner" role="status" aria-label="Loading page"><div className="spinner" /></div>;
}

function ProtectedRoute({ children }) {
  const { user, userProfile, loading } = useAuth();
  if (loading) return <div className="loading-spinner"><div className="spinner"></div></div>;
  if (!user || !userProfile) return <Navigate to="/login" replace />;
  return children;
}


function RoleRoute({ allow, children }) {
  const auth = useAuth();
  const permitted = allow.some(check => check(auth));
  if (!permitted) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<PageLoader />}>
        <Routes>
        <Route path="/login" element={<Login />} />
        
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />

          {/* Single-Window Student Master Records */}
          <Route path="/students" element={<StudentList />} />
          <Route
            path="/students/add"
            element={
              <RoleRoute allow={[a => a.isHOD, a => a.isMentor]}>
                <StudentForm />
              </RoleRoute>
            }
          />
          <Route path="/students/:studentId" element={<StudentRecord />} />
          <Route
            path="/students/:studentId/edit"
            element={
              <RoleRoute allow={[a => a.isHOD, a => a.canActAsMentor]}>
                <StudentForm />
              </RoleRoute>
            }
          />

          {/* Cross-Student Interaction & Placement Archives */}
          <Route path="/interactions" element={<InteractionList />} />
          <Route
            path="/interactions/new"
            element={
              <RoleRoute allow={[a => a.isHOD, a => a.canActAsMentor]}>
                <InteractionForm />
              </RoleRoute>
            }
          />
          <Route
            path="/interactions/new/:studentId"
            element={
              <RoleRoute allow={[a => a.isHOD, a => a.canActAsMentor]}>
                <InteractionForm />
              </RoleRoute>
            }
          />
          <Route path="/meetings" element={<Navigate to="/interactions" replace />} />
          <Route path="/meetings/*" element={<Navigate to="/interactions" replace />} />
          <Route path="/placement" element={<PlacementList />} />
          <Route path="/resume" element={<Navigate to="/students" replace />} />

          {/* Reports */}
          <Route path="/reports" element={<Reports />} />

          {/* Administrative Settings & Audit */}
          <Route
            path="/settings"
            element={
              <RoleRoute allow={[a => a.isAdmin, a => a.isHOD]}>
                <Settings />
              </RoleRoute>
            }
          />
          <Route
            path="/settings/audit"
            element={
              <RoleRoute allow={[a => a.isAdmin, a => a.isHOS, a => a.isHOD]}>
                <AuditLogs />
              </RoleRoute>
            }
          />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
