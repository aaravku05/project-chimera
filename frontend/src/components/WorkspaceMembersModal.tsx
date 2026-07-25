import React, { useState, useEffect } from 'react';
import { useWorkspaces } from '../contexts/WorkspaceContext';
import { Users, X, UserPlus, Shield, UserMinus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

interface Member {
  user_id: string;
  username: string;
  role: string;
  joined_at: string;
}

interface Props {
  onClose: () => void;
}

export const WorkspaceMembersModal: React.FC<Props> = ({ onClose }) => {
  const { activeWorkspaceId, removeMember } = useWorkspaces();
  const { user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [inviteUsername, setInviteUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    fetchMembers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorkspaceId]);

  const fetchMembers = async () => {
    const token = localStorage.getItem('token');
    const backendUrl = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api';
    try {
      const res = await fetch(`${backendUrl}/workspaces/${activeWorkspaceId}/members`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMembers(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteUsername.trim()) return;
    setInviting(true);
    
    const token = localStorage.getItem('token');
    const backendUrl = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api';
    
    try {
      const res = await fetch(`${backendUrl}/workspaces/${activeWorkspaceId}/members`, {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username: inviteUsername.trim() })
      });
      
      const data = await res.json();
      
      if (res.ok) {
        toast.success(data.message, { style: { background: '#18181b', color: '#34d399', border: '1px solid #065f46' } });
        setInviteUsername('');
        fetchMembers();
      } else {
        toast.error(data.detail || 'Failed to invite user', { style: { background: '#18181b', color: '#ef4444', border: '1px solid #7f1d1d' } });
      }
    } catch {
      toast.error('Network error');
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveMember = async (userId: string, username: string) => {
    const isSelf = userId === user?.id;
    const msg = isSelf 
      ? "Are you sure you want to leave this workspace? You will lose access immediately." 
      : `Are you sure you want to remove ${username} from this workspace?`;
      
    if (window.confirm(msg)) {
      const success = await removeMember(activeWorkspaceId!, userId);
      if (success) {
        toast.success(isSelf ? "You have left the workspace" : `${username} removed`);
        if (isSelf) {
          onClose();
        } else {
          setMembers(prev => prev.filter(m => m.user_id !== userId));
        }
      } else {
        toast.error(isSelf ? 'Failed to leave workspace' : 'Failed to remove member');
      }
    }
  };

  const currentUserRole = members.find(m => m.user_id === user?.id)?.role;
  const isAdmin = currentUserRole === 'admin';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="glass-card-heavy rounded-3xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col font-sans transition-colors">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-zinc-200/60 dark:border-zinc-800/60 bg-white/40 dark:bg-zinc-900/30">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center shadow-md shadow-indigo-600/20">
              <Users className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="flex flex-col">
              <h3 className="text-sm font-extrabold text-zinc-900 dark:text-zinc-100">Workspace Members</h3>
              <span className="text-[10px] text-indigo-600 dark:text-indigo-400 uppercase tracking-wider font-mono font-bold">Team Clearance</span>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 text-zinc-400 hover:text-red-500 rounded-xl hover:bg-white/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Invite Form */}
        <div className="p-5 border-b border-zinc-200/60 dark:border-zinc-800/60">
          <form onSubmit={handleInvite} className="flex gap-2">
            <input 
              type="text" 
              placeholder="Username to invite..." 
              value={inviteUsername}
              onChange={(e) => setInviteUsername(e.target.value)}
              className="flex-1 bg-white/70 dark:bg-zinc-950/80 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl px-4 py-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-indigo-500 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 font-semibold shadow-xs"
            />
            <button 
              type="submit" 
              disabled={inviting || !inviteUsername.trim()}
              className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white px-4 py-2.5 rounded-2xl text-xs font-bold disabled:opacity-40 transition-all flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer disabled:cursor-not-allowed hover:scale-[1.02]"
            >
              <UserPlus className="w-3.5 h-3.5" /> {inviting ? 'Inviting...' : 'Invite'}
            </button>
          </form>
        </div>

        {/* Members List */}
        <div className="p-3 overflow-y-auto max-h-64 custom-scrollbar">
          {loading ? (
            <div className="p-6 text-center text-zinc-400 dark:text-zinc-500 text-xs italic font-mono">Loading team members...</div>
          ) : (
            <div className="flex flex-col gap-2">
              {members.map(member => (
                <div key={member.user_id} className="flex items-center justify-between p-3 bg-white/50 dark:bg-zinc-900/40 border border-zinc-200/60 dark:border-zinc-800/60 rounded-2xl transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center font-black text-white text-xs uppercase shadow-xs">
                      {member.username.charAt(0)}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{member.username}</div>
                      <div className="text-[10px] text-zinc-400 dark:text-zinc-500">Joined {new Date(member.joined_at).toLocaleDateString()}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 px-2.5 py-1 bg-white/80 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80 rounded-xl text-[10px] font-bold">
                      {member.role === 'admin' ? <Shield className="w-3 h-3 text-indigo-500" /> : <Users className="w-3 h-3 text-zinc-400" />}
                      <span className={member.role === 'admin' ? 'text-indigo-600 dark:text-indigo-400 uppercase font-black' : 'text-zinc-500 uppercase'}>
                        {member.role}
                      </span>
                    </div>
                    {(isAdmin && member.role !== 'admin') || (user?.id === member.user_id && member.role !== 'admin') ? (
                      <button 
                        onClick={() => handleRemoveMember(member.user_id, member.username)}
                        className="p-1.5 text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors cursor-pointer"
                        title={user?.id === member.user_id ? "Leave Workspace" : "Remove Member"}
                      >
                        <UserMinus className="w-3 h-3" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
