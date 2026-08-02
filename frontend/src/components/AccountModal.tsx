import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { X, User as UserIcon, Lock, Mail, Phone, ShieldCheck, Key, Save, CheckCircle2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface AccountModalProps {
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ onClose }) => {
  const { user, token, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'profile' | 'password'>('profile');

  // Profile Form State
  const [displayName, setDisplayName] = useState(user?.username || '');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  // Change Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const backendUrl = import.meta.env.VITE_API_URL || '';

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || displayName.length < 2) {
      toast.error('Name must be at least 2 characters long.');
      return;
    }

    setIsUpdatingProfile(true);
    try {
      const res = await fetch(`${backendUrl}/api/auth/profile`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ display_name: displayName.trim() }),
      });

      if (res.ok) {
        await refreshUser();
        toast.success('Profile name updated successfully!');
      } else {
        const data = await res.json();
        toast.error(data.detail || 'Failed to update profile.');
      }
    } catch {
      toast.error('Network connection error.');
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (!/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('New password must contain at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const res = await fetch(`${backendUrl}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });

      if (res.ok) {
        toast.success('Password changed successfully!');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        const data = await res.json();
        setPasswordError(data.detail || 'Failed to change password.');
      }
    } catch {
      setPasswordError('Network connection error.');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in">
      <div className="glass-card-heavy rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-white/20 dark:border-zinc-800/80">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-zinc-200/50 dark:border-zinc-800/60 bg-white/40 dark:bg-zinc-900/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <UserIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight">
                My Account
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                Manage your identity and authentication security
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-xl hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex border-b border-zinc-200/50 dark:border-zinc-800/60 bg-zinc-100/50 dark:bg-zinc-950/50 p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex-1 py-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" /> Account Details
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('password')}
            className={`flex-1 py-2.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'password'
                ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Key className="w-3.5 h-3.5" /> Change Password
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {activeTab === 'profile' ? (
            /* PROFILE DETAILS TAB */
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              {/* Display Name (Editable) */}
              <div>
                <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  Display Name
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-3.5 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                    required
                  />
                  <UserIcon className="w-4 h-4 text-zinc-400 absolute left-4 top-4" />
                </div>
              </div>

              {/* Email Address (Hard-Locked) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                    Email Address
                  </label>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> VERIFIED & LOCKED
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="email"
                    value={user?.email || 'N/A'}
                    disabled
                    className="w-full bg-zinc-200/50 dark:bg-zinc-900/60 border border-zinc-300/40 dark:border-zinc-800/60 rounded-2xl p-3.5 pl-11 pr-10 text-zinc-500 dark:text-zinc-400 font-mono text-xs cursor-not-allowed select-none"
                  />
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-4 top-4" />
                  <Lock className="w-3.5 h-3.5 text-zinc-400 absolute right-4 top-4" />
                </div>
              </div>

              {/* Phone Number (Hard-Locked) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
                    Phone Number
                  </label>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> VERIFIED & LOCKED
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={user?.phone_number || 'N/A'}
                    disabled
                    className="w-full bg-zinc-200/50 dark:bg-zinc-900/60 border border-zinc-300/40 dark:border-zinc-800/60 rounded-2xl p-3.5 pl-11 pr-10 text-zinc-500 dark:text-zinc-400 font-mono text-xs cursor-not-allowed select-none"
                  />
                  <Phone className="w-4 h-4 text-zinc-400 absolute left-4 top-4" />
                  <Lock className="w-3.5 h-3.5 text-zinc-400 absolute right-4 top-4" />
                </div>
              </div>

              {/* Tier & Quotas */}
              <div className="pt-2">
                <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">Account Tier</p>
                    <p className="text-xs font-extrabold text-indigo-600 dark:text-indigo-300 uppercase mt-0.5">
                      {user?.plan_tier || 'Free Tier'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">Rate Limits</p>
                    <p className="text-xs font-mono font-bold text-zinc-700 dark:text-zinc-300 mt-0.5">
                      {user?.rate_limit_rpm || 2} RPM / {user?.rate_limit_rpd || 5} RPD
                    </p>
                  </div>
                </div>
              </div>

              {/* Save Profile Button */}
              <button
                type="submit"
                disabled={isUpdatingProfile}
                className="w-full group bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 hover:from-indigo-500 hover:to-violet-600 text-white font-extrabold py-3.5 rounded-2xl transition-all shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/40 flex items-center justify-center gap-2 mt-4 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              >
                {isUpdatingProfile ? (
                  'Saving Changes...'
                ) : (
                  <>
                    <Save className="w-4 h-4" /> Save Profile Name
                  </>
                )}
              </button>
            </form>
          ) : (
            /* CHANGE PASSWORD TAB */
            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordError && (
                <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-400 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-3.5 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                    required
                  />
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-4 top-4" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    placeholder="Min 8 characters (1 letter, 1 number)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-3.5 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                    required
                  />
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-4 top-4" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider mb-2">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl p-3.5 pl-11 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/20 transition-all font-semibold text-sm shadow-sm"
                    required
                  />
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-4 top-4" />
                </div>
              </div>

              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="w-full group bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 hover:from-indigo-500 hover:to-violet-600 text-white font-extrabold py-3.5 rounded-2xl transition-all shadow-lg shadow-indigo-600/30 hover:shadow-indigo-600/40 flex items-center justify-center gap-2 mt-4 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              >
                {isUpdatingPassword ? (
                  'Updating Password...'
                ) : (
                  <>
                    <Key className="w-4 h-4" /> Update Password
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
