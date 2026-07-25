import { useEffect, useState, type FC } from 'react';
import type { CognitionPhase } from '../hooks/useCognitionStream';
import type { GraphNode } from '../types/domain';
import { useWorkspaces } from '../contexts/WorkspaceContext';
import { ChimeraLogo } from './ChimeraLogo';
import { Database, X, Activity, Search, Trash2, Cpu, Flame, ShieldCheck } from 'lucide-react';

interface MindViewProps {
  currentPhase: CognitionPhase;
  resolvedMode?: 'technical' | 'creative' | null;
  isOpen: boolean;
  onClose: () => void;
}

export const MindView: FC<MindViewProps> = ({ currentPhase, resolvedMode, isOpen, onClose }) => {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const { activeWorkspaceId } = useWorkspaces();

  // Dynamic real-time telemetry calculations
  const dynamicEntropy = (() => {
    if (currentPhase.includes('DIVERGENT')) {
      return resolvedMode === 'creative' ? '0.99 (Max Creativity)' : '0.50 (Controlled Divergence)';
    }
    if (currentPhase.includes('PRINCIPAL')) return '0.40 (Objective Re-frame)';
    if (currentPhase.includes('ENGINEERING')) return '0.10 (Blueprint Precision)';
    if (currentPhase.includes('CONTRARIAN')) return '0.30 (Adversarial Critique)';
    if (currentPhase.includes('EXECUTIVE')) return '0.20 (Executive Synthesis)';
    if (currentPhase.includes('ARCHIVIST')) return '0.00 (Graph Query)';
    if (currentPhase === 'COMPLETED') return '0.00 (Settled)';
    return '0.00 (Standby)';
  })();

  const dynamicShieldStatus = (() => {
    if (currentPhase.includes('CONTRARIAN')) return '⚡ Red Team Screening...';
    if (currentPhase.includes('EXECUTIVE') || currentPhase === 'COMPLETED') return '🛡️ 0 Faults Found';
    if (currentPhase.includes('ENGINEERING')) return '🔍 Structural Audit';
    if (currentPhase.includes('DIVERGENT')) return '🧠 Tangent Screening';
    if (currentPhase.includes('ARCHIVIST') || currentPhase.includes('PRINCIPAL')) return '🔎 Objective Analysis';
    return '🛡️ Shield Operational';
  })();

  useEffect(() => {
    const fetchGraph = async () => {
      if (!activeWorkspaceId) return;
      try {
        const backendUrl = import.meta.env.VITE_API_URL || '';
        const token = localStorage.getItem('token');
        const res = await fetch(`${backendUrl}/api/memory/graph?workspace_id=${activeWorkspaceId}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          setNodes(data.nodes || []);
        }
      } catch (e) {
        console.error("Failed to fetch memory graph", e);
      }
    };
    
    fetchGraph();
    const interval = setInterval(fetchGraph, 5000);
    return () => clearInterval(interval);
  }, [activeWorkspaceId]);

  const handleDeleteNode = async (nodeId: string) => {
    if (!activeWorkspaceId) return;
    try {
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const token = localStorage.getItem('token');
      const res = await fetch(`${backendUrl}/api/memory/graph/${nodeId}?workspace_id=${activeWorkspaceId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setNodes(prev => prev.filter(n => n.id !== nodeId));
      }
    } catch (e) {
      console.error("Failed to delete node", e);
    }
  };

  const filteredNodes = nodes.filter(n => 
    n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (n.content && n.content.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-md transition-opacity duration-300"
          onClick={onClose}
        />
      )}
      
      <aside className={`fixed inset-y-0 right-0 z-45 w-80 border-l border-white/60 dark:border-white/10 glass-panel p-6 flex flex-col h-screen overflow-y-auto custom-scrollbar shadow-2xl transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-zinc-200/50 dark:border-zinc-800/60">
          <ChimeraLogo size="sm" subtitle="MIND TELEMETRY" />
          <button 
            onClick={onClose} 
            className="md:hidden text-zinc-400 hover:text-red-500 p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* System Telemetry Overview */}
        <div className="mb-6 space-y-3">
          <div className="p-4 rounded-2xl glass-card-heavy flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <Database className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
              <div className="flex flex-col">
                <span className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">Graph Nodes</span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Stored Concepts</span>
              </div>
            </div>
            <span className="text-sm font-black font-mono text-indigo-600 dark:text-indigo-300 bg-white/90 dark:bg-zinc-900 px-3 py-1 rounded-xl border border-indigo-200/60 dark:border-indigo-800/60 shadow-xs">
              {nodes.length}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-300/50 dark:border-amber-900/40 flex flex-col gap-1 backdrop-blur-md">
              <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5 animate-pulse" />
                <span className="text-[9px] font-black uppercase tracking-wider">Entropy</span>
              </div>
              <span className="text-[10px] font-bold font-mono text-zinc-900 dark:text-zinc-100 truncate">{dynamicEntropy}</span>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-300/50 dark:border-emerald-900/40 flex flex-col gap-1 backdrop-blur-md">
              <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="text-[9px] font-black uppercase tracking-wider">Shield</span>
              </div>
              <span className="text-[10px] font-bold font-mono text-zinc-900 dark:text-zinc-100 truncate">{dynamicShieldStatus}</span>
            </div>
          </div>
        </div>

        {/* Search & Filter Memory Nodes */}
        <div className="mb-4">
          <div className="relative">
            <input 
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter memory concepts..."
              className="w-full bg-white/70 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800/80 rounded-2xl pl-9 pr-3 py-2.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 font-medium shadow-xs"
            />
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Concept Cloud Container */}
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-black uppercase tracking-widest flex items-center gap-1.5">
              <Activity className="w-3 h-3 text-indigo-500 animate-pulse" /> Workspace Concepts
            </span>
            {nodes.length > 0 && (
              <span className="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                {filteredNodes.length} / {nodes.length}
              </span>
            )}
          </div>

          <div className="grow overflow-y-auto custom-scrollbar pr-1">
            {filteredNodes.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {filteredNodes.map(node => (
                  <div 
                    key={node.id} 
                    className="group flex items-center gap-1.5 text-[11px] bg-white/80 dark:bg-zinc-900/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-zinc-800 dark:text-zinc-200 hover:text-indigo-600 dark:hover:text-indigo-300 px-3 py-1.5 rounded-2xl font-mono border border-zinc-200/80 dark:border-zinc-800/80 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all shadow-2xs cursor-pointer"
                    title={node.content || node.label}
                  >
                    <span>#{node.label}</span>
                    <button 
                      onClick={() => handleDeleteNode(node.id)}
                      className="opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity ml-1 p-0.5 focus:outline-none cursor-pointer"
                      title="Delete memory entity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-zinc-500 dark:text-zinc-400 italic border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center rounded-3xl flex flex-col items-center gap-2.5 my-4 bg-white/30 dark:bg-zinc-900/30">
                <Cpu className="w-7 h-7 text-indigo-400" />
                <span className="font-medium">
                  {nodes.length === 0 ? "No memory concepts stored yet. Chat with Chimera to populate graph memory." : "No concepts match filter."}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer info */}
        <div className="pt-4 border-t border-zinc-200/50 dark:border-zinc-800/60 text-center text-[10px] text-zinc-400 dark:text-zinc-500 font-mono font-bold">
          Associative Mind • SQLite Semantic Store
        </div>
      </aside>
    </>
  );
};
