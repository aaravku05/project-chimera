import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ChimeraLogo } from './ChimeraLogo';
import { Lock, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';

export const ResetPasswordView: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!token) {
      setError('Invalid or missing password reset token.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setError('Password must contain at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          new_password: newPassword,
        }),
      });

      if (res.ok) {
        setSuccess(true);
        setTimeout(() => navigate('/login', { replace: true }), 2500);
      } else {
        const data = await res.json();
        setError(data.detail || 'Password reset failed. Token may be expired.');
      }
    } catch {
      setError('Network connection error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center font-sans antialiased bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 relative overflow-hidden transition-colors duration-500 p-4">
      {/* Dynamic plasma background */}
      <div className="absolute top-[-20%] left-[-15%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-indigo-500/35 via-violet-500/25 to-purple-600/30 dark:from-indigo-600/25 dark:to-purple-900/35 blur-[140px] pointer-events-none opacity-90 animate-plasma-1" />
      <div className="absolute bottom-[-15%] right-[-15%] w-[55%] h-[55%] rounded-full bg-gradient-to-tl from-cyan-400/25 via-teal-500/25 to-emerald-500/25 dark:from-emerald-900/25 dark:to-teal-900/25 blur-[140px] pointer-events-none opacity-80 animate-plasma-2" />

      <div className="w-full max-w-md z-10 relative">
        <div className="flex flex-col items-center mb-6">
          <ChimeraLogo size="xl" className="items-center" />
        </div>

        <div className="glass-card-heavy rounded-3xl p-8 md:p-9 shadow-2xl">
          <div className="mb-6">
            <h3 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight">
              Reset Your Password
            </h3>
            <p className="text-xs md:text-sm text-zinc-600 dark:text-zinc-400 mt-1 font-medium">
              Choose a new strong password for your account.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success ? (
            <div className="py-8 text-center space-y-3 animate-in zoom-in-95">
              <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto animate-bounce" />
              <h4 className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">Password Reset Complete!</h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Redirecting to sign-in screen...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-3.5">
                <div className="relative">
                  <input
                    type="password"
                    placeholder="New Password (min 8 chars, 1 letter, 1 number)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                    required
                  />
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                </div>
                <div className="relative">
                  <input
                    type="password"
                    placeholder="Confirm New Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-4 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                    required
                  />
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-4 top-4.5" />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full group bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 hover:from-indigo-500 hover:to-violet-600 text-white font-extrabold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/40 flex items-center justify-center gap-2 mt-3 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              >
                {isLoading ? (
                  'Updating Password...'
                ) : (
                  <>
                    Confirm Reset <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
