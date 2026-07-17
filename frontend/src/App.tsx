import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ChatConsole } from './components/ChatConsole';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { WorkspaceProvider } from './contexts/WorkspaceContext';
import { AuthView } from './components/AuthView';
import { AdminDashboard } from './components/AdminDashboard';
import { LogOut, ShieldAlert } from 'lucide-react';

const ProtectedRoute = ({ children, requireAdmin = false }: { children: React.ReactNode, requireAdmin?: boolean }) => {
  const { user, token, isLoading, logout } = useAuth();
  
  if (isLoading) return <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-emerald-500 font-mono">INITIALIZING...</div>;
  if (!token || !user) return <Navigate to="/login" replace />;
  
  if (!user.is_approved) {
    return (
      <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-4">
        <ShieldAlert className="w-16 h-16 text-amber-500 mb-6" />
        <h2 className="text-2xl text-amber-400 font-mono mb-2 text-center uppercase tracking-widest">Clearance Pending</h2>
        <p className="text-zinc-400 mb-8 max-w-md text-center">Your account has been created but requires administrator approval before you can access the Cognition OS.</p>
        <button onClick={logout} className="text-zinc-500 hover:text-zinc-300 underline flex items-center gap-2">
          <LogOut className="w-4 h-4"/> Sign Out
        </button>
      </div>
    );
  }

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  
  return <>{children}</>;
};

const AuthWrapper = () => {
  const { token, isLoading } = useAuth();
  if (isLoading) return null;
  return token ? <Navigate to="/" replace /> : <AuthView />;
};

import { ThemeProvider } from './contexts/ThemeContext';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <WorkspaceProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<AuthWrapper />} />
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
