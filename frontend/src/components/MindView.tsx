import { useEffect, useState, type FC } from 'react';
import type { CognitionPhase } from '../hooks/useCognitionStream';
import type { GraphNode } from '../types/domain';
import { useWorkspaces } from '../contexts/WorkspaceContext';
import { Brain, Code, ShieldAlert, CheckCircle, X, Activity, Search, Database, RotateCcw, Zap, HardDrive, Trash2 } from 'lucide-react';

interface MindViewProps {
  currentPhase: CognitionPhase;
  isOpen: boolean;
  onClose: () => void;
}

export const MindView: FC<MindViewProps> = ({ currentPhase, isOpen, onClose }) => {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const { activeWorkspaceId } = useWorkspaces();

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

  const isArchivist = currentPhase.startsWith('ARCHIVIST_RETRIEVAL') || currentPhase === 'INITIALIZING';
  const isPrincipal = currentPhase.startsWith('PRINCIPAL_ANALYSIS');
  const isDiverging = currentPhase.startsWith('DIVERGENT_EXPLORATION');
  const isStructuring = currentPhase.startsWith('ENGINEERING_STRUCTURING');
  const isDebating = currentPhase.startsWith('CONTRARIAN_DEBATE');
  const isExecutive = currentPhase.startsWith('EXECUTIVE');

  const iterationMatch = currentPhase.match(/_V(\d+)/);
  const iterationNum = iterationMatch ? parseInt(iterationMatch[1], 10) : 1;
  const isRerouting = iterationNum > 1;

  const filteredNodes = nodes.filter(n => 
    n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (n.content && n.content.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/40 z-30 md:hidden backdrop-blur-xs"
          onClick={onClose}
        />
      )}
      
      <aside className={`fixed inset-y-0 right-0 z-45 w-80 border-l border-zinc-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md p-5 flex flex-col h-screen overflow-y-auto custom-scrollbar shadow-xl dark:shadow-2xl transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        {/* Header */}
        <div className="flex items-center justify-between mb-5 pb-3 border-b border-zinc-100 dark:border-zinc-900">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-indigo-500" />
            <div className="flex flex-col">
              <h2 className="text-sm font-bold tracking-wide text-zinc-900 dark:text-zinc-100">Mind Telemetry</h2>
              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase tracking-widest font-mono">Cognitive Pipeline & Memory</span>
            </div>
          </div>
          <button onClick={onClose} className="md:hidden text-zinc-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── AGENTS PIPELINE VISUALIZER (High Contrast) ── */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-500" />
              <h3 className="text-[11px] font-extrabold tracking-wider text-zinc-600 dark:text-zinc-300 uppercase">Live Pipeline</h3>
            </div>
            {isRerouting && (
              <div className="flex items-center gap-1 bg-red-500/10 text-red-500 dark:text-red-400 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase animate-pulse">
                <RotateCcw className="w-3 h-3" />
                Loop: V{iterationNum}
              </div>
            )}
          </div>
          
          <div className="relative flex flex-col w-full space-y-2.5">
            <div className="absolute top-8 bottom-8 left-5 w-[2px] bg-zinc-200 dark:bg-zinc-800/80 z-0"></div>

            {/* 1. ARCHIVIST */}
            <div className={`relative z-10 flex items-center gap-3 p-2.5 rounded-2xl border transition-all duration-300 ${
              isArchivist 
                ? 'bg-teal-500/15 border-teal-500/60 shadow-md shadow-teal-500/10 ring-2 ring-teal-500/40' 
                : 'bg-white dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 opacity-90'
            }`}>
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${isArchivist ? 'bg-teal-500 text-white shadow-md shadow-teal-500/30 animate-pulse' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-300'}`}>
                <Database className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isArchivist ? 'text-teal-600 dark:text-teal-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                  1. Archivist
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Fetches semantic context</span>
              </div>
            </div>

            {/* 2. PRINCIPAL */}
            <div className={`relative z-10 flex items-center gap-3 p-2.5 rounded-2xl border transition-all duration-300 ${
              isPrincipal 
                ? 'bg-amber-500/15 border-amber-500/60 shadow-md shadow-amber-500/10 ring-2 ring-amber-500/40' 
                : 'bg-white dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 opacity-90'
            }`}>
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${isPrincipal ? 'bg-amber-500 text-white shadow-md shadow-amber-500/30 animate-pulse' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-300'}`}>
                <Search className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isPrincipal ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                  2. Principal
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Reframes true objective</span>
              </div>
            </div>

            {/* 3. DIVERGENT */}
            <div className={`relative z-10 flex items-center gap-3 p-2.5 rounded-2xl border transition-all duration-300 ${
              isDiverging 
                ? 'bg-purple-500/15 border-purple-500/60 shadow-md shadow-purple-500/10 ring-2 ring-purple-500/40' 
                : 'bg-white dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 opacity-90'
            }`}>
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${isDiverging ? 'bg-purple-500 text-white shadow-md shadow-purple-500/30 animate-pulse' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-300'}`}>
                <Brain className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isDiverging ? 'text-purple-600 dark:text-purple-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                  3. Divergent
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Brainstorms alternatives</span>
              </div>
            </div>

            {/* 4. ENGINEER */}
            <div className={`relative z-10 flex items-center gap-3 p-2.5 rounded-2xl border transition-all duration-300 ${
              isStructuring 
                ? 'bg-blue-500/15 border-blue-500/60 shadow-md shadow-blue-500/10 ring-2 ring-blue-500/40' 
                : 'bg-white dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 opacity-90'
            }`}>
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${isStructuring ? 'bg-blue-500 text-white shadow-md shadow-blue-500/30 animate-pulse' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-300'}`}>
                <Code className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isStructuring ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                  4. Architect
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Structures architecture</span>
              </div>
            </div>

            {/* 5. CONTRARIAN */}
            <div className={`relative z-10 flex items-center gap-3 p-2.5 rounded-2xl border transition-all duration-300 ${
              isDebating 
                ? 'bg-rose-500/15 border-rose-500/60 shadow-md shadow-rose-500/10 ring-2 ring-rose-500/40' 
                : 'bg-white dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 opacity-90'
            }`}>
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${isDebating ? 'bg-rose-500 text-white shadow-md shadow-rose-500/30 animate-pulse' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-300'}`}>
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isDebating ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                  5. Red Team
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Attacks vulnerabilities</span>
              </div>
            </div>

            {/* 6. EXECUTIVE */}
            <div className={`relative z-10 flex items-center gap-3 p-2.5 rounded-2xl border transition-all duration-300 ${
              isExecutive 
                ? 'bg-emerald-500/15 border-emerald-500/60 shadow-md shadow-emerald-500/10 ring-2 ring-emerald-500/40' 
                : 'bg-white dark:bg-zinc-900/90 border-zinc-200 dark:border-zinc-800 opacity-90'
            }`}>
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${isExecutive ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 animate-pulse' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-300'}`}>
                <CheckCircle className="w-4 h-4" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isExecutive ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-800 dark:text-zinc-200'}`}>
                  6. Executive
                </span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium">Decides & Synthesizes</span>
              </div>
            </div>
          </div>
        </div>

        {/* System Telemetry Overview */}
        <div className="mb-4 space-y-2 border-t border-zinc-100 dark:border-zinc-900 pt-4">
          <div className="p-3 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">Graph Nodes</span>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400">Stored Concepts</span>
              </div>
            </div>
            <span className="text-xs font-extrabold font-mono text-indigo-600 dark:text-indigo-400 bg-white dark:bg-zinc-900 px-2.5 py-1 rounded-xl border border-indigo-200/50 dark:border-indigo-800/50 shadow-xs">
              {nodes.length}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800/60 flex flex-col gap-0.5">
              <div className="flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                <Zap className="w-3 h-3 text-amber-500" />
                <span className="text-[9px] font-bold uppercase tracking-wider">Engine</span>
              </div>
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Random Walk</span>
            </div>

            <div className="p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/60 dark:border-zinc-800/60 flex flex-col gap-0.5">
              <div className="flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                <HardDrive className="w-3 h-3 text-teal-500" />
                <span className="text-[9px] font-bold uppercase tracking-wider">Storage</span>
              </div>
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">SQLite Graph</span>
            </div>
          </div>
        </div>

        {/* Concept Cloud Search & Tags */}
        <div className="flex-1 flex flex-col min-h-0 pt-2 border-t border-zinc-100 dark:border-zinc-900">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-zinc-600 dark:text-zinc-300 font-extrabold uppercase tracking-widest flex items-center gap-1.5">
              Memory Concepts
            </span>
            {nodes.length > 0 && (
              <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                {filteredNodes.length} / {nodes.length}
              </span>
            )}
          </div>

          <div className="mb-2">
            <div className="relative">
              <input 
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter concepts..."
                className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 font-mono"
              />
              <Search className="w-3 h-3 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="grow overflow-y-auto custom-scrollbar pr-1">
            {filteredNodes.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {filteredNodes.map(node => (
                  <span 
                    key={node.id} 
                    className="group flex items-center gap-1 text-[10px] bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 px-2.5 py-1 rounded-xl font-mono border border-zinc-200 dark:border-zinc-800 transition-colors shadow-2xs hover:border-indigo-300 dark:hover:border-indigo-800"
                    title={node.content || node.label}
                  >
                    #{node.label}
                    <button 
                      onClick={() => handleDeleteNode(node.id)}
                      className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-red-500 transition-opacity ml-1 focus:outline-none cursor-pointer"
                      title="Delete entity"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-xs text-zinc-500 dark:text-zinc-400 italic border border-dashed border-zinc-200 dark:border-zinc-800 p-4 text-center rounded-2xl">
                {nodes.length === 0 ? "Memory graph empty." : "No matching concepts."}
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
