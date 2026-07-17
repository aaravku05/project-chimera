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
        fetchMembers(); // refresh list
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg shadow-2xl w-full max-w-md overflow-hidden flex flex-col font-mono text-emerald-700 dark:text-emerald-400 transition-colors">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 transition-colors">
          <div className="flex items-center gap-2 font-bold uppercase tracking-widest text-emerald-500">
            <Users className="w-5 h-5" /> Workspace Team
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-emerald-400 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invite Form */}
        <div className="p-5 border-b border-zinc-200 dark:border-zinc-800/50 transition-colors">
          <form onSubmit={handleInvite} className="flex gap-2">
            <input 
              type="text" 
              placeholder="Username to invite..." 
              value={inviteUsername}
              onChange={(e) => setInviteUsername(e.target.value)}
              className="flex-1 bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-800 rounded px-3 py-2 text-sm text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-emerald-500/50 transition-colors placeholder:text-zinc-400 dark:placeholder:text-zinc-700"
            />
            <button 
              type="submit" 
              disabled={inviting || !inviteUsername.trim()}
              className="bg-emerald-100 dark:bg-emerald-900/30 hover:bg-emerald-200 dark:hover:bg-emerald-800/50 border border-emerald-300 dark:border-emerald-800/50 text-emerald-700 dark:text-emerald-400 px-4 py-2 rounded text-sm uppercase tracking-widest font-bold disabled:opacity-50 transition-all flex items-center gap-2"
            >
              <UserPlus className="w-4 h-4" /> {inviting ? 'Inviting' : 'Invite'}
            </button>
          </form>
        </div>

        {/* Members List */}
        <div className="p-2 overflow-y-auto max-h-64 custom-scrollbar">
          {loading ? (
            <div className="p-4 text-center text-zinc-500 dark:text-zinc-600 text-xs italic">Loading members...</div>
          ) : (
            <div className="flex flex-col gap-1">
              {members.map(member => (
                <div key={member.user_id} className="flex items-center justify-between p-3 hover:bg-zinc-100 dark:hover:bg-zinc-900/30 rounded-md transition-colors border border-transparent hover:border-zinc-200 dark:hover:border-zinc-800/50">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-900 flex items-center justify-center font-bold text-emerald-600 dark:text-emerald-500 uppercase">
                      {member.username.charAt(0)}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-zinc-800 dark:text-zinc-200">{member.username}</div>
                      <div className="text-[10px] text-zinc-500 uppercase tracking-wider mt-0.5">Joined {new Date(member.joined_at).toLocaleDateString()}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 px-2 py-1 bg-zinc-100 dark:bg-zinc-900 rounded text-xs transition-colors">
                      {member.role === 'admin' ? <Shield className="w-3 h-3 text-emerald-600" /> : <Users className="w-3 h-3 text-zinc-500 dark:text-zinc-600" />}
                      <span className={member.role === 'admin' ? 'text-emerald-600 font-bold uppercase' : 'text-zinc-600 dark:text-zinc-500 uppercase'}>
                        {member.role}
                      </span>
                    </div>
                    {(isAdmin && member.role !== 'admin') || (user?.id === member.user_id && member.role !== 'admin') ? (
                      <button 
                        onClick={() => handleRemoveMember(member.user_id, member.username)}
                        className="p-1.5 text-zinc-600 hover:text-red-400 hover:bg-red-950/30 rounded transition-colors"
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
