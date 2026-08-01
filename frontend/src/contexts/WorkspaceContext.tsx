import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
}

export interface ChatSession {
  id: string;
  workspace_id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface WorkspaceContextType {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  setActiveWorkspaceId: (id: string) => void;
  sessions: ChatSession[];
  activeSessionId: string | null;
  setActiveSessionId: (id: string | null) => void;
  createSession: () => Promise<ChatSession | null>;
  renameSession: (id: string, title: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  createWorkspace: (name: string) => Promise<Workspace | null>;
  deleteWorkspace: (id: string) => Promise<void>;
  removeMember: (workspaceId: string, userId: string) => Promise<boolean>;
  loading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);
const API_URL = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api';

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, user } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch workspaces
  useEffect(() => {
    if (!token || !user?.is_phone_verified || user?.status !== 'ACTIVE') return;
    fetch(`${API_URL}/workspaces`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setWorkspaces(data);
        if (data.length > 0 && !activeWorkspaceId) {
          setActiveWorkspaceId(data[0].id);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error("Failed to load workspaces", err);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user]);

  // Fetch sessions — and clear stale state immediately on workspace switch
  useEffect(() => {
    // BUG 4 FIX: Immediately clear old sessions when workspace changes
    setSessions([]);
    setActiveSessionId(null);
    
    if (!token || !activeWorkspaceId) return;
    fetch(`${API_URL}/workspaces/${activeWorkspaceId}/sessions`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(data => {
        setSessions(data);
        if (data.length > 0) {
          setActiveSessionId(data[0].id);
        }
      })
      .catch(console.error);
  }, [token, activeWorkspaceId]);

  const createSession = async () => {
    if (!token || !activeWorkspaceId) return null;
    try {
      const res = await fetch(`${API_URL}/workspaces/${activeWorkspaceId}/sessions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace_id: activeWorkspaceId })
      });
      const session = await res.json();
      setSessions(prev => [session, ...prev]);
      setActiveSessionId(session.id);
      return session;
    } catch (err) {
      console.error(err);
      return null;
    }
  };

  const renameSession = async (id: string, title: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/sessions/${id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title })
      });
      if (res.ok) {
        setSessions(prev => prev.map(s => s.id === id ? { ...s, title } : s));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteSession = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/sessions/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s.id !== id));
        if (activeSessionId === id) setActiveSessionId(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const createWorkspace = async (name: string) => {
    if (!token) return null;
    try {
      const res = await fetch(`${API_URL}/workspaces`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      if (res.ok) {
        const ws = await res.json();
        setWorkspaces(prev => [...prev, ws]);
        setActiveWorkspaceId(ws.id);
        return ws;
      }
      return null;
    } catch (err) {
      console.error(err);
      return null;
    }
  };

  const deleteWorkspace = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/workspaces/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        // BUG 3 FIX: Compute remaining inside the setter to avoid stale closure
        setWorkspaces(prev => {
          const remaining = prev.filter(w => w.id !== id);
          // Switch to first remaining workspace, or null
          if (activeWorkspaceId === id) {
            setActiveWorkspaceId(remaining.length > 0 ? remaining[0].id : null);
          }
          return remaining;
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const removeMember = async (workspaceId: string, userId: string) => {
    if (!token) return false;
    try {
      const res = await fetch(`${API_URL}/workspaces/${workspaceId}/members/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok && userId === user?.id) {
        setWorkspaces(prev => {
          const remaining = prev.filter(w => w.id !== workspaceId);
          if (activeWorkspaceId === workspaceId) {
            setActiveWorkspaceId(remaining.length > 0 ? remaining[0].id : null);
          }
          return remaining;
        });
      }
      return res.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  return (
    <WorkspaceContext.Provider value={{
      workspaces, activeWorkspaceId, setActiveWorkspaceId,
      sessions, activeSessionId, setActiveSessionId, createSession, 
      renameSession, deleteSession, createWorkspace, deleteWorkspace, removeMember, loading
    }}>
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspaces = () => {
  const context = useContext(WorkspaceContext);
  if (context === undefined) throw new Error("useWorkspaces must be used within a WorkspaceProvider");
  return context;
};
