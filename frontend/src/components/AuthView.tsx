import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { ChimeraLogo } from './ChimeraLogo';
import { ArrowRight, UserPlus, Sun, Moon, Mail, Lock, User as UserIcon, KeyRound, CheckCircle2, ArrowLeft } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase';

export const AuthView: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  
  // Login State
  const [emailOrUsername, setEmailOrUsername] = useState('');
  
  // Signup State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Forgot Password State
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSuccessMessage, setForgotSuccessMessage] = useState('');
  const [isForgotLoading, setIsForgotLoading] = useState(false);
  
  const [error, setError] = useState('');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const backendUrl = import.meta.env.VITE_API_URL || '';

    try {
      if (isLogin) {
        const formData = new URLSearchParams();
        formData.append('username', emailOrUsername);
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
          setError('Invalid credentials. Please check your details and try again.');
        }
      } else {
        // Signup Validation
        if (!name.trim()) {
          setError('Please enter your full name.');
          return;
        }
        if (!email.includes('@')) {
          setError('Please enter a valid email address.');
          return;
        }
        if (password.length < 8) {
          setError('Password must be at least 8 characters long.');
          return;
        }
        if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
          setError('Password must contain at least one letter and one number.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }

        const res = await fetch(`${backendUrl}/api/auth/register/email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            display_name: name.trim(),
            email: email.trim(),
            password,
          }),
        });
        
        if (res.ok) {
          const data = await res.json();
          // Auto-login: registration returns JWT token directly
          login(data.access_token);
        } else {
          const data = await res.json();
          setError(data.detail || 'Registration failed. Email might already be registered.');
        }
      }
    } catch {
      setError('Network connection error. Please check backend status.');
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setForgotSuccessMessage('');

    if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setIsForgotLoading(true);
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });

      if (res.ok) {
        setForgotSuccessMessage('If an account exists for this email, a password reset link has been sent to your inbox.');
      } else {
        const data = await res.json();
        setError(data.detail || 'Failed to request password reset.');
      }
    } catch {
      setError('Network connection error. Please try again.');
    } finally {
      setIsForgotLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setIsGoogleLoading(true);
    const backendUrl = import.meta.env.VITE_API_URL || '';

    try {
      const idToken = await signInWithGoogle();
      const res = await fetch(`${backendUrl}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: idToken }),
      });

      if (res.ok) {
        const data = await res.json();
        login(data.access_token);
      } else {
        const data = await res.json();
        setError(data.detail || 'Google sign-in failed on backend.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Google sign-in popup failed or was closed.');
    } finally {
      setIsGoogleLoading(false);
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
        <div className="flex flex-col items-center mb-6">
          <ChimeraLogo size="xl" className="items-center" />
        </div>

        {/* Heavy Glassmorphic Auth Card */}
        <div className="glass-card-heavy rounded-3xl p-8 md:p-9 shadow-2xl">
          {isForgotPassword ? (
            /* FORGOT PASSWORD MODE */
            <div>
              <div className="mb-6">
                <button
                  onClick={() => { setIsForgotPassword(false); setError(''); setForgotSuccessMessage(''); }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline mb-3 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
                </button>
                <h3 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight">
                  Forgot Password?
                </h3>
                <p className="text-xs md:text-sm text-zinc-600 dark:text-zinc-400 mt-1 font-medium">
                  Enter your registered email to receive a password reset link.
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-bold animate-in fade-in backdrop-blur-md">
                  {error}
                </div>
              )}

              {forgotSuccessMessage ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold space-y-2 animate-in zoom-in-95">
                  <div className="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                    <CheckCircle2 className="w-4 h-4" /> Reset Email Sent!
                  </div>
                  <p>{forgotSuccessMessage}</p>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="relative">
                    <input
                      type="email"
                      placeholder="Enter registered email address"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                      required
                    />
                    <Mail className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                  </div>

                  <button
                    type="submit"
                    disabled={isForgotLoading}
                    className="w-full group bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 hover:from-indigo-500 hover:to-violet-600 text-white font-extrabold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/40 flex items-center justify-center gap-2 mt-3 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                  >
                    {isForgotLoading ? (
                      'Sending Link...'
                    ) : (
                      <>
                        Send Reset Link <KeyRound className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* STANDARD LOGIN / SIGNUP MODE */
            <div>
              <div className="mb-6">
                <h3 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight">
                  {isLogin ? 'Welcome Back' : 'Create Account'}
                </h3>
                <p className="text-xs md:text-sm text-zinc-600 dark:text-zinc-400 mt-1 font-medium">
                  {isLogin ? 'Sign in to access your cognition terminal.' : 'Join the multi-agent cognition network.'}
                </p>
              </div>

              {/* Google OAuth Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading}
                className="w-full flex items-center justify-center gap-3 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800 font-extrabold py-3.5 px-4 rounded-2xl shadow-sm hover:shadow transition-all cursor-pointer mb-5 text-sm"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                {isGoogleLoading ? 'Connecting...' : 'Continue with Google'}
              </button>

              <div className="relative flex py-2 items-center mb-5">
                <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800"></div>
                <span className="flex-shrink mx-4 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Or email & password</span>
                <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800"></div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-bold animate-in fade-in zoom-in-95 backdrop-blur-md">
                    {error}
                  </div>
                )}

                <div className="space-y-3.5">
                  {isLogin ? (
                    <>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Email or Username"
                          value={emailOrUsername}
                          onChange={(e) => setEmailOrUsername(e.target.value)}
                          className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                          required
                        />
                        <Mail className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                      </div>
                      <div className="relative">
                        <input
                          type="password"
                          placeholder="Password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                          required
                        />
                        <Lock className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                      </div>

                      {/* Forgot Password Link */}
                      <div className="flex justify-end pr-1">
                        <button
                          type="button"
                          onClick={() => { setIsForgotPassword(true); setError(''); setForgotEmail(emailOrUsername.includes('@') ? emailOrUsername : ''); }}
                          className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-bold transition-colors cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Full Name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                          required
                        />
                        <UserIcon className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                      </div>
                      <div className="relative">
                        <input
                          type="email"
                          placeholder="Email Address"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                          required
                        />
                        <Mail className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                      </div>
                      <div className="relative">
                        <input
                          type="password"
                          placeholder="Password (min 8 chars, 1 letter, 1 number)"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                          required
                        />
                        <Lock className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                      </div>
                      <div className="relative">
                        <input
                          type="password"
                          placeholder="Confirm Password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                          required
                        />
                        <Lock className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                      </div>
                    </>
                  )}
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

              <div className="mt-6 pt-6 border-t border-zinc-200/50 dark:border-zinc-800/60 text-center space-y-3">
                <p className="text-zinc-600 dark:text-zinc-400 text-xs font-semibold">
                  {isLogin ? "New to Chimera? " : "Already have an account? "}
                  <button
                    onClick={() => { setIsLogin(!isLogin); setError(''); setPassword(''); setConfirmPassword(''); setName(''); setEmail(''); setEmailOrUsername(''); }}
                    className="text-indigo-600 dark:text-indigo-400 hover:underline font-extrabold transition-colors ml-1 cursor-pointer"
                  >
                    {isLogin ? 'Sign up' : 'Log in instead'}
                  </button>
                </p>
                <p className="text-[10px] text-zinc-400 dark:text-zinc-500 font-medium max-w-xs mx-auto leading-normal">
                  ⚡ Beta Notice: Chimera uses Google Gemini API Free Tier. AI prompts may be processed by Google for model training per Google Terms.
                </p>
                <div className="flex items-center justify-center gap-3 text-[10px] text-zinc-400 dark:text-zinc-500 font-semibold">
                  <a href="/legal/privacy" className="hover:text-indigo-500 transition-colors">Privacy Policy</a>
                  <span>·</span>
                  <a href="/legal/terms" className="hover:text-indigo-500 transition-colors">Terms of Service</a>
                  <span>·</span>
                  <a href="/legal/cookies" className="hover:text-indigo-500 transition-colors">Cookies</a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
