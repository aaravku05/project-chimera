import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { ChimeraLogo } from './ChimeraLogo';
import { ArrowRight, UserPlus, CheckCircle, Sun, Moon } from 'lucide-react';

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
    <div className="min-h-screen flex items-center justify-center font-sans antialiased bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 relative overflow-hidden transition-colors duration-500 p-4">
      
      {/* Top Right Theme Toggle Button */}
      <div className="absolute top-6 right-6 z-20">
        <button
          onClick={toggleTheme}
          className="p-3 text-zinc-600 hover:text-indigo-600 dark:text-zinc-300 dark:hover:text-indigo-300 rounded-2xl hover:bg-white/80 dark:hover:bg-zinc-800/80 border border-white/60 dark:border-zinc-800/60 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-md transition-all shadow-md cursor-pointer"
          title="Toggle Theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
        </button>
      </div>
      
      {/* Ambient Heavy Glassmorphic Dynamic Plasma Background Orbs */}
      <div className="absolute top-[-20%] left-[-15%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-indigo-500/35 via-violet-500/25 to-purple-600/30 dark:from-indigo-600/25 dark:to-purple-900/35 blur-[140px] pointer-events-none opacity-90 animate-plasma-1" />
      <div className="absolute bottom-[-15%] right-[-15%] w-[55%] h-[55%] rounded-full bg-gradient-to-tl from-cyan-400/25 via-teal-500/25 to-emerald-500/25 dark:from-emerald-900/25 dark:to-teal-900/25 blur-[140px] pointer-events-none opacity-80 animate-plasma-2" />

      <div className="w-full max-w-md z-10 relative">
        
        {/* Floating Brand Badge */}
        <div className="flex flex-col items-center mb-8">
          <ChimeraLogo size="xl" className="items-center" />
        </div>

        {/* Heavy Glassmorphic Auth Card */}
        <div className="glass-card-heavy rounded-3xl p-8 md:p-9 shadow-2xl">
          <div className="mb-6">
            <h3 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight">
              {isLogin ? 'Welcome Back' : 'Create Account'}
            </h3>
            <p className="text-xs md:text-sm text-zinc-600 dark:text-zinc-400 mt-1 font-medium">
              {isLogin ? 'Sign in to access your cognition terminal.' : 'Join the multi-agent cognition network.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-bold animate-in fade-in zoom-in-95 backdrop-blur-md">
                {error}
              </div>
            )}
            
            {isSuccess && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-300 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-2 animate-in fade-in zoom-in-95 backdrop-blur-md">
                <CheckCircle className="w-4 h-4 text-emerald-500" /> Registration successful! Redirecting to sign in...
              </div>
            )}

            <div className="space-y-3.5">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                  required
                />
              </div>
              <div className="relative">
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full group bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 hover:from-indigo-500 hover:to-violet-600 text-white font-extrabold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/40 flex items-center justify-center gap-2 mt-3 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
            >
              {isLogin ? (
                <>Sign In <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" /></>
              ) : (
                <>Create Account <UserPlus className="w-4 h-4 group-hover:scale-110 transition-transform" /></>
              )}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-zinc-200/50 dark:border-zinc-800/60 text-center">
            <p className="text-zinc-600 dark:text-zinc-400 text-xs font-semibold">
              {isLogin ? "New to Chimera? " : "Already have an account? "}
              <button
                onClick={() => { setIsLogin(!isLogin); setError(''); setIsSuccess(false); }}
                className="text-indigo-600 dark:text-indigo-400 hover:underline font-extrabold transition-colors ml-1 cursor-pointer"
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
