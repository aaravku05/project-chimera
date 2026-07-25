import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Shield, Check, Settings2, X, Trash2, ArrowLeft } from 'lucide-react';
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

  const handleApprove = async (userId: string) => {
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${backendUrl}/api/admin/users/${userId}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        toast.success("User approved");
        fetchUsers();
      } else {
        toast.error("Failed to approve user");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRateLimit = async (userId: string, currentRpm: number, currentRpd: number) => {
    const defaultRpm = currentRpm ?? 2;
    const defaultRpd = currentRpd ?? 50;

    const newRpm = prompt('Enter new RPM (Requests Per Minute) limit:', defaultRpm.toString());
    if (newRpm === null) return; // User clicked Cancel
    const parsedRpm = parseInt(newRpm, 10);
    if (isNaN(parsedRpm)) return;

    const newRpd = prompt('Enter new RPD (Requests Per Day) limit:', defaultRpd.toString());
    if (newRpd === null) return; // User clicked Cancel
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
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-4">
            <Shield className="w-8 h-8 text-emerald-500" />
            <h1 className="text-3xl font-bold uppercase tracking-widest text-emerald-400">Admin Override</h1>
          </div>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-300 hover:text-white transition-all"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Terminal
          </button>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl">
          <table className="w-full text-left">
            <thead className="bg-zinc-950 border-b border-zinc-800 text-zinc-400 uppercase text-xs tracking-wider">
              <tr>
                <th className="p-4">Username</th>
                <th className="p-4">Role</th>
                <th className="p-4">Status</th>
                <th className="p-4">Limits (RPM / RPD)</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-zinc-800/50 transition-colors">
                  <td className="p-4 font-mono">{u.username}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 text-xs rounded-full ${u.role === 'admin' ? 'bg-purple-900/50 text-purple-400' : 'bg-blue-900/50 text-blue-400'}`}>
                      {u.role}
                    </span>
                  </td>
                  <td className="p-4">
                    {u.is_approved ? (
                      <span className="flex items-center gap-2 text-emerald-400 text-sm"><Check className="w-4 h-4"/> Approved</span>
                    ) : (
                      <span className="flex items-center gap-2 text-amber-400 text-sm"><X className="w-4 h-4"/> Pending</span>
                    )}
                  </td>
                  <td className="p-4 font-mono">{u.rate_limit_rpm} / {u.rate_limit_rpd}</td>
                  <td className="p-4 text-right space-x-3">
                    {!u.is_approved && (
                      <button 
                        onClick={() => handleApprove(u.id)}
                        className="px-3 py-1 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-zinc-950 rounded text-sm transition-colors"
                      >
                        Approve
                      </button>
                    )}
                    <button 
                      onClick={() => handleRateLimit(u.id, u.rate_limit_rpm, u.rate_limit_rpd)}
                      className="px-3 py-1 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 rounded text-sm transition-colors flex items-center gap-2 inline-flex"
                    >
                      <Settings2 className="w-4 h-4" /> Limits
                    </button>
                    <button 
                      onClick={() => handleDelete(u.id, u.username)}
                      className="px-3 py-1 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded text-sm transition-colors flex items-center gap-2 inline-flex"
                      title="Delete User"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
