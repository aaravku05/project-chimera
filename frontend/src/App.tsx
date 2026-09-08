import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ChatConsole } from './components/ChatConsole';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { WorkspaceProvider } from './contexts/WorkspaceContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthView } from './components/AuthView';
import { AdminDashboard } from './components/AdminDashboard';
import { ResetPasswordView } from './components/ResetPasswordView';
import { LegalPage } from './components/LegalPage';
const ProtectedRoute = ({ children, requireAdmin = false }: { children: React.ReactNode, requireAdmin?: boolean }) => {
  const { user, token, isLoading } = useAuth();
  
  if (isLoading) return <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-emerald-500 font-mono">INITIALIZING...</div>;
  if (!token || !user) return <Navigate to="/login" replace />;

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
};

const AuthWrapper = () => {
  const { user, token, isLoading } = useAuth();
  if (isLoading) return null;
  if (token && user) {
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
