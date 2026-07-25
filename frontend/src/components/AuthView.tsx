import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { Sparkles, ArrowRight, UserPlus, CheckCircle, Sun, Moon } from 'lucide-react';

export const AuthView: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSuccess(false);
    const backendUrl = import.meta.env.VITE_API_URL || '';

    try {
      if (isLogin) {
        const formData = new URLSearchParams();
        formData.append('username', username);
        formData.append('password', password);

        const res = await fetch(`${backendUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formData,
        });
        
        if (res.ok) {
          const data = await res.json();
          login(data.access_token);
        } else {
          setError('Invalid credentials. Please verify your identity.');
        }
      } else {
        const res = await fetch(`${backendUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        
        if (res.ok) {
          setIsSuccess(true);
          setTimeout(() => setIsLogin(true), 1500);
        } else {
          setError('Registration failed. Username might be taken.');
        }
      }
    } catch {
      setError('Network synchronization error. Check connection.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center font-sans antialiased bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 relative overflow-hidden transition-colors duration-500 p-4">
      
      {/* Top Right Theme Toggle */}
      <div className="absolute top-6 right-6 z-20">
        <button
          onClick={toggleTheme}
          className="p-2.5 text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/60 dark:border-zinc-800/60 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md transition-all shadow-xs"
          title="Toggle Theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
      
      {/* Aesthetic Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-br from-indigo-300 to-purple-300 dark:from-indigo-900/30 dark:to-purple-900/30 opacity-30 blur-[100px] animate-pulse"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-tl from-emerald-300 to-teal-300 dark:from-emerald-900/20 dark:to-teal-900/20 opacity-20 blur-[120px] animate-pulse" style={{ animationDelay: '2s' }}></div>

      <div className="w-full max-w-md z-10 relative">
        
        {/* Floating Brand Badge */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-600/30 mb-5 animate-bounce">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-zinc-800 via-indigo-900 to-zinc-900 dark:from-zinc-100 dark:via-indigo-300 dark:to-zinc-200 tracking-tight text-center">
            Chimera OS
          </h2>
          <p className="text-indigo-500/80 dark:text-indigo-400/80 font-medium text-xs uppercase tracking-widest mt-2">Cognition OS</p>
        </div>

        {/* Glassmorphic Auth Card */}
        <div className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border border-white/50 dark:border-zinc-800/80 rounded-3xl p-8 shadow-xl dark:shadow-2xl">
          <div className="mb-6">
            <h3 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">{isLogin ? 'Welcome back' : 'Create account'}</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">{isLogin ? 'Sign in to your cognition terminal.' : 'Join the multi-agent network.'}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm font-medium animate-in fade-in zoom-in-95">
                {error}
              </div>
            )}
            
            {isSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-700 text-sm font-medium flex items-center gap-2 animate-in fade-in zoom-in-95">
                <CheckCircle className="w-4 h-4" /> Registration successful!
              </div>
            )}

            <div className="space-y-3">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-sm shadow-sm"
                  required
                />
              </div>
              <div className="relative">
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all font-medium text-sm shadow-sm"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full group bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-md shadow-indigo-600/20 hover:shadow-lg hover:shadow-indigo-600/30 flex items-center justify-center gap-2 mt-2"
            >
              {isLogin ? (
                <>Sign In <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" /></>
              ) : (
                <>Create Account <UserPlus className="w-4 h-4 group-hover:scale-110 transition-transform" /></>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-zinc-100 text-center">
            <p className="text-zinc-500 text-sm font-medium">
              {isLogin ? "New to Chimera? " : "Already have an account? "}
              <button
                onClick={() => { setIsLogin(!isLogin); setError(''); setIsSuccess(false); }}
                className="text-indigo-600 hover:text-indigo-800 font-bold transition-colors"
              >
                {isLogin ? 'Sign up' : 'Log in instead'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
