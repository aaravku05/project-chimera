import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { ChimeraLogo } from './ChimeraLogo';
import { Check, Settings2, Trash2, ArrowLeft, PhoneCall } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

export const AdminDashboard: React.FC = () => {
  const { token, user } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const fetchUsers = async () => {
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/admin/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUsers(data);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleStatusChange = async (userId: string, newStatus: string) => {
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/admin/users/${userId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        toast.success(`User status updated to ${newStatus}`);
        fetchUsers();
      } else {
        toast.error("Failed to update user status");
      }
    } catch (e) {
      console.error(e);
      toast.error("Network error updating status");
    }
  };

  const handlePhoneOverride = async (userId: string, currentPhone: string) => {
    const defaultPhone = currentPhone && currentPhone !== "+910000000000" ? currentPhone : "";
    const phoneInput = prompt("Enter phone number to verify for this user (e.g. +919876543210):", defaultPhone);
    if (phoneInput === null) return;

    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/admin/users/${userId}/verify-phone-override`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          phone_number: phoneInput.trim() || "+910000000000",
          is_phone_verified: true,
          status: "ACTIVE"
        })
      });

      if (res.ok) {
        toast.success("Phone verification override successful!");
        fetchUsers();
      } else {
        const data = await res.json();
        toast.error(data.detail || "Failed to override phone verification");
      }
    } catch (e) {
      console.error(e);
      toast.error("Network error during phone override");
    }
  };

  const handleRateLimit = async (userId: string, currentRpm: number, currentRpd: number) => {
    const defaultRpm = currentRpm ?? 2;
    const defaultRpd = currentRpd ?? 50;

    const newRpm = prompt('Enter new RPM (Requests Per Minute) limit:', defaultRpm.toString());
    if (newRpm === null) return;
    const parsedRpm = parseInt(newRpm, 10);
    if (isNaN(parsedRpm)) return;

    const newRpd = prompt('Enter new RPD (Requests Per Day) limit:', defaultRpd.toString());
    if (newRpd === null) return;
    const parsedRpd = parseInt(newRpd, 10);
    if (isNaN(parsedRpd)) return;
    
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/admin/users/${userId}/limits`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({ rate_limit_rpm: parsedRpm, rate_limit_rpd: parsedRpd })
      });
      if (res.ok) {
        toast.success("Limits updated");
        fetchUsers();
      } else {
        toast.error("Failed to update limits");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (userId: string, username: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete the user '${username}'?`)) return;
    
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        toast.success(`User '${username}' deleted successfully`);
        fetchUsers();
      } else {
        const data = await res.json();
        toast.error(data.detail || `Failed to delete user '${username}'`);
      }
    } catch (e) {
      console.error(e);
      toast.error('Network error during user deletion');
    }
  };

  if (user?.role !== 'admin') {
    return <div className="text-red-500 p-8">Access Denied: Admin clearance required.</div>;
  }

  return (
    <div className="min-h-screen bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 p-4 md:p-8 relative overflow-hidden font-sans">
      {/* Background Plasma Orb */}
      <div className="absolute top-[-15%] left-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-br from-indigo-500/25 to-purple-600/25 blur-[140px] pointer-events-none opacity-80 animate-plasma-1" />

      <div className="max-w-7xl mx-auto z-10 relative">
        <div className="flex items-center justify-between mb-8 border-b border-zinc-200/60 dark:border-zinc-800/60 pb-4">
          <div className="flex items-center gap-3">
            <ChimeraLogo size="lg" subtitle="ADMIN CLEARANCE" />
          </div>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-4 py-2.5 bg-white/80 dark:bg-zinc-900/80 hover:bg-white dark:hover:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl text-xs font-bold text-zinc-700 dark:text-zinc-300 transition-all shadow-xs cursor-pointer hover:scale-[1.02]"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Terminal
          </button>
        </div>

        <div className="glass-card-heavy rounded-3xl overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-white/80 dark:bg-zinc-900/80 border-b border-zinc-200/60 dark:border-zinc-800/60 text-zinc-400 uppercase text-[10px] font-extrabold tracking-widest">
                <tr>
                  <th className="p-4">User Identity</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Account Status</th>
                  <th className="p-4">Phone Verification</th>
                  <th className="p-4">Quotas (RPM / RPD)</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/50 dark:divide-zinc-800/50 text-xs font-medium">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/60 dark:hover:bg-zinc-800/40 transition-colors">
                    {/* User Identity */}
                    <td className="p-4">
                      <div className="font-mono font-bold text-zinc-900 dark:text-zinc-100">{u.username}</div>
                      {u.email && <div className="text-[11px] text-zinc-500 font-normal">{u.email}</div>}
                    </td>

                    {/* Role */}
                    <td className="p-4">
                      <span className={`px-2.5 py-1 text-[10px] font-black rounded-full uppercase border ${
                        u.role === 'admin' 
                          ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-300/50 dark:border-purple-800/50' 
                          : 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-300/50 dark:border-blue-800/50'
                      }`}>
                        {u.role}
                      </span>
                    </td>

                    {/* Account Status Control (ACTIVE, PENDING_PHONE_VERIFICATION, SUSPENDED) */}
                    <td className="p-4">
                      <select
                        value={u.status || 'ACTIVE'}
                        onChange={(e) => handleStatusChange(u.id, e.target.value)}
                        className={`text-[11px] font-bold rounded-xl px-2.5 py-1.5 border cursor-pointer focus:outline-none transition-all ${
                          u.status === 'ACTIVE'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/50 dark:border-emerald-800/50'
                            : u.status === 'SUSPENDED'
                              ? 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-300/50 dark:border-red-800/50'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300/50 dark:border-amber-800/50'
                        }`}
                      >
                        <option value="ACTIVE" className="bg-white dark:bg-zinc-900 text-emerald-600">ACTIVE</option>
                        <option value="PENDING_PHONE_VERIFICATION" className="bg-white dark:bg-zinc-900 text-amber-600">PENDING PHONE VERIFY</option>
                        <option value="SUSPENDED" className="bg-white dark:bg-zinc-900 text-red-600">SUSPENDED</option>
                      </select>
                    </td>

                    {/* Phone Verification State + Override Status */}
                    <td className="p-4">
                      {u.is_phone_verified ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold border border-emerald-300/50 dark:border-emerald-800/50">
                            <Check className="w-3 h-3 text-emerald-500"/> Verified
                          </span>
                          {u.phone_number && <div className="text-[11px] font-mono text-zinc-400 mt-1">{u.phone_number}</div>}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold border border-amber-300/50 dark:border-amber-800/50">
                            Unverified
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Rate Limits */}
                    <td className="p-4 font-mono font-bold text-zinc-700 dark:text-zinc-300">{u.rate_limit_rpm} / {u.rate_limit_rpd}</td>

                    {/* Action Buttons */}
                    <td className="p-4 text-right space-x-2">
                      {/* Manual Phone Verification Override Button */}
                      <button
                        onClick={() => handlePhoneOverride(u.id, u.phone_number)}
                        className="px-3 py-1.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white border border-indigo-200/80 dark:border-indigo-800/80 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                        title="Force Verify Phone & Unlock User Account"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>Force Verify</span>
                      </button>

                      <button 
                        onClick={() => handleRateLimit(u.id, u.rate_limit_rpm, u.rate_limit_rpd)}
                        className="px-3 py-1.5 bg-white dark:bg-zinc-850 text-zinc-700 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-300 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Settings2 className="w-3.5 h-3.5" /> Limits
                      </button>

                      {u.id !== user?.id && (
                        <button 
                          onClick={() => handleDelete(u.id, u.username)}
                          className="px-3 py-1.5 bg-red-500/10 text-red-600 hover:bg-red-500 hover:text-white rounded-xl text-xs font-bold transition-all inline-flex items-center gap-1.5 cursor-pointer"
                          title="Delete User"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
