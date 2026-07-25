import React, { useState } from 'react';
import { useWorkspaces } from '../contexts/WorkspaceContext';
import { useAuth } from '../contexts/AuthContext';
import { Plus, MessageSquare, Folder, Pencil, Trash2, Users, LogOut, X, ChevronDown } from 'lucide-react';
import { WorkspaceMembersModal } from './WorkspaceMembersModal';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const [showMembersModal, setShowMembersModal] = useState(false);
  const {  
    workspaces, activeWorkspaceId, setActiveWorkspaceId, 
    sessions, activeSessionId, setActiveSessionId, createSession,
    createWorkspace, renameSession, deleteSession, deleteWorkspace, removeMember
  } = useWorkspaces();
  const { user } = useAuth();
  
  const activeWorkspace = workspaces.find(w => w.id === activeWorkspaceId);
  const isOwner = activeWorkspace?.owner_id === user?.id;

  const handleNewWorkspace = async () => {
    const name = window.prompt("Workspace identifier / name:");
    if (name && name.trim()) {
      await createWorkspace(name.trim());
    }
  };

  const handleRename = async (e: React.MouseEvent, id: string, oldTitle: string) => {
    e.stopPropagation();
    const newTitle = window.prompt("Rename this thread:", oldTitle);
    if (newTitle && newTitle.trim() && newTitle !== oldTitle) {
      await renameSession(id, newTitle.trim());
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (window.confirm("Archive/Delete this chat thread?")) {
      await deleteSession(id);
    }
  };

  const handleDeleteWorkspace = async () => {
    if (!activeWorkspaceId) return;
    if (window.confirm("Delete workspace permanently? This removes all session memories!")) {
      await deleteWorkspace(activeWorkspaceId);
    }
  };

  const handleLeaveWorkspace = async () => {
    if (!activeWorkspaceId || !user?.id) return;
    if (window.confirm("Revoke your membership and leave workspace?")) {
      await removeMember(activeWorkspaceId, user.id);
    }
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/40 z-30 md:hidden backdrop-blur-xs"
          onClick={onClose}
        />
      )}
      
      <div className={`fixed inset-y-0 left-0 z-40 w-72 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-xl border-r border-zinc-200 dark:border-zinc-800/80 flex flex-col h-screen text-zinc-700 dark:text-zinc-300 font-sans shadow-xl dark:shadow-2xl transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        
        {/* Workspace Selection Area */}
        <div className="p-5 border-b border-zinc-100 dark:border-zinc-900 bg-zinc-50/50 dark:bg-zinc-900/10">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 dark:text-zinc-500 font-extrabold uppercase tracking-widest">
              <Folder className="w-3.5 h-3.5 text-indigo-500" /> workspace
            </div>
            
            <div className="flex items-center gap-0.5">
              {activeWorkspaceId && (
                isOwner ? (
                  <button onClick={handleDeleteWorkspace} className="text-zinc-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors" title="Delete Workspace">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button onClick={handleLeaveWorkspace} className="text-zinc-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors" title="Leave Workspace">
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                )
              )}
              <button onClick={() => setShowMembersModal(true)} className="text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors" title="Workspace Team">
                <Users className="w-3.5 h-3.5" />
              </button>
              <button onClick={handleNewWorkspace} className="text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors" title="Create Workspace">
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button onClick={onClose} className="md:hidden text-zinc-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors ml-1" title="Close Sidebar">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          
          <div className="relative">
            <select 
              className="w-full appearance-none bg-white/80 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-xl pl-3 pr-10 py-2.5 text-xs font-semibold focus:outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all shadow-xs cursor-pointer"
              value={activeWorkspaceId || ''}
              onChange={(e) => setActiveWorkspaceId(e.target.value)}
            >
              {workspaces.map(ws => (
                <option key={ws.id} value={ws.id}>{ws.name}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
          </div>
        </div>

        {/* Create Session Action */}
        <div className="px-5 py-4">
          <button 
            onClick={createSession}
            className="w-full flex items-center justify-center gap-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-900/30 border border-indigo-100 dark:border-indigo-900/40 text-indigo-600 dark:text-indigo-400 py-2.5 rounded-xl text-xs font-bold shadow-xs hover:shadow-sm transition-all"
          >
            <Plus className="w-3.5 h-3.5" /> New Discussion
          </button>
        </div>

        {/* Discussions List */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 custom-scrollbar">
          <div className="text-[10px] text-zinc-400 dark:text-zinc-500 font-extrabold uppercase tracking-widest mb-3 pl-2">Recent Threads</div>
          <div className="flex flex-col gap-1">
            {sessions.map(session => (
              <button
                key={session.id}
                onClick={() => setActiveSessionId(session.id)}
                className={`group w-full text-left flex items-center justify-between px-3 py-2.5 rounded-xl transition-all duration-200 ${
                  activeSessionId === session.id 
                    ? 'bg-indigo-50/80 dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 border-l-4 border-indigo-500 border-y border-r border-indigo-200/50 dark:border-zinc-800/80 font-bold shadow-xs' 
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900/40 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <MessageSquare className={`w-3.5 h-3.5 flex-shrink-0 ${activeSessionId === session.id ? 'text-indigo-500' : 'text-zinc-400 dark:text-zinc-400'}`} />
                  <span className="truncate text-xs">{session.title}</span>
                </div>
                
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <div 
                    onClick={(e) => handleRename(e, session.id, session.title)}
                    className="p-1 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-lg transition-colors"
                    title="Rename"
                  >
                    <Pencil className="w-3 h-3" />
                  </div>
                  <div 
                    onClick={(e) => handleDelete(e, session.id)}
                    className="p-1 hover:text-red-500 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="w-3 h-3" />
                  </div>
                </div>
              </button>
            ))}
            {sessions.length === 0 && (
              <div className="text-center text-zinc-400 dark:text-zinc-650 text-xs mt-6 italic">No threads found.</div>
            )}
          </div>
        </div>

        {showMembersModal && (
          <WorkspaceMembersModal onClose={() => setShowMembersModal(false)} />
        )}
      </div>
    </>
  );
};
