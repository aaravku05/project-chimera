import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ChatConsole } from './components/ChatConsole';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { WorkspaceProvider } from './contexts/WorkspaceContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthView } from './components/AuthView';
import { AdminDashboard } from './components/AdminDashboard';
import { PhoneVerification } from './components/PhoneVerification';
import { ResetPasswordView } from './components/ResetPasswordView';
import { LegalPage } from './components/LegalPage';
const ProtectedRoute = ({ children, requireAdmin = false }: { children: React.ReactNode, requireAdmin?: boolean }) => {
  const { user, token, isLoading } = useAuth();
  const location = useLocation();
  
  if (isLoading) return <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-emerald-500 font-mono">INITIALIZING...</div>;
  if (!token || !user) return <Navigate to="/login" replace />;
  
  // Direct unverified phone users to /verify-phone
  if ((!user.is_phone_verified || user.status === 'PENDING_PHONE_VERIFICATION') && location.pathname !== '/verify-phone') {
    return <Navigate to="/verify-phone" replace />;
  }

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
};

const AuthWrapper = () => {
  const { user, token, isLoading } = useAuth();
  if (isLoading) return null;
  if (token && user) {
    if (!user.is_phone_verified || user.status === 'PENDING_PHONE_VERIFICATION') {
      return <Navigate to="/verify-phone" replace />;
    }
    return <Navigate to="/" replace />;
  }
  return <AuthView />;
};


function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <WorkspaceProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<AuthWrapper />} />
              <Route path="/reset-password" element={<ResetPasswordView />} />
              <Route path="/legal/:section" element={<LegalPage />} />
              <Route path="/verify-phone" element={
                <ProtectedRoute>
                  <PhoneVerification />
                </ProtectedRoute>
              } />
              <Route path="/admin" element={
                <ProtectedRoute requireAdmin={true}>
                  <AdminDashboard />
                </ProtectedRoute>
              } />
              <Route path="/" element={
                <ProtectedRoute>
                  <ChatConsole />
                </ProtectedRoute>
              } />
            </Routes>
          </BrowserRouter>
        </WorkspaceProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;

