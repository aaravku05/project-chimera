import { useEffect, useState, type FC } from 'react';
import type { CognitionPhase } from '../hooks/useCognitionStream';
import type { GraphNode } from '../types/domain';
import { useWorkspaces } from '../contexts/WorkspaceContext';
import { Brain, Code, ShieldAlert, CheckCircle, X, Activity, Search, Database, RotateCcw } from 'lucide-react';

interface MindViewProps {
  currentPhase: CognitionPhase;
  isOpen: boolean;
  onClose: () => void;
}

export const MindView: FC<MindViewProps> = ({ currentPhase, isOpen, onClose }) => {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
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
          setNodes(data.nodes);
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

  const isPrincipal = currentPhase.startsWith('PRINCIPAL_ANALYSIS');
  const isArchivist = currentPhase.startsWith('PRINCIPAL_ANALYSIS') || currentPhase.startsWith('DIVERGENT'); // Keep active while fetching
  const isDiverging = currentPhase.startsWith('DIVERGENT_EXPLORATION');
  const isStructuring = currentPhase.startsWith('ENGINEERING_STRUCTURING');
  const isDebating = currentPhase.startsWith('CONTRARIAN_DEBATE');
  const isExecutive = currentPhase.startsWith('EXECUTIVE');

  const iterationMatch = currentPhase.match(/_V(\d+)/);
  const iterationNum = iterationMatch ? parseInt(iterationMatch[1], 10) : 1;
  const isRerouting = iterationNum > 1;

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/40 z-30 md:hidden backdrop-blur-xs"
          onClick={onClose}
        />
      )}
      
      <aside className={`fixed inset-y-0 right-0 z-45 w-80 border-l border-zinc-200/80 dark:border-zinc-800/80 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md p-6 flex flex-col h-screen overflow-y-auto custom-scrollbar shadow-xl dark:shadow-2xl transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        {/* Mobile Header for MindView */}
        <div className="flex md:hidden items-center justify-between mb-6 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-indigo-500" />
            <h2 className="text-sm font-bold tracking-wide text-zinc-800 dark:text-zinc-200">System Mind</h2>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      
        {/* ── AGENTS PIPELINE VISUALIZER ── */}
        <div className="mb-10 md:mt-2">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-500 hidden md:block" />
              <h2 className="text-xs font-extrabold tracking-wider text-zinc-400 dark:text-zinc-500 uppercase hidden md:block">Agent Pipeline</h2>
            </div>
            {isRerouting && (
              <div className="flex items-center gap-1 bg-red-500/10 text-red-500 dark:text-red-400 px-2 py-1 rounded-md text-[10px] font-bold uppercase animate-pulse">
                <RotateCcw className="w-3 h-3" />
                Loop: V{iterationNum}
              </div>
            )}
          </div>
          
          <div className="relative flex flex-col w-full space-y-4">
            {/* Visual connecting thread */}
            <div className="absolute top-10 bottom-10 left-6 w-[2px] bg-zinc-200 dark:bg-zinc-800/50 z-0"></div>

            {/* PRINCIPAL */}
            <div className={`relative z-10 flex gap-4 p-3 rounded-2xl border transition-all duration-300 ${isPrincipal ? 'bg-amber-500/10 border-amber-400/50 shadow-md shadow-amber-500/5 scale-[1.02]' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 opacity-60'}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${isPrincipal ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'}`}>
                <Search className="w-4.5 h-4.5" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isPrincipal ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                  1. Principal
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">Reframes true objective</span>
              </div>
            </div>

            {/* ARCHIVIST */}
            <div className={`relative z-10 flex gap-4 p-3 rounded-2xl border transition-all duration-300 ${isArchivist ? 'bg-teal-500/10 border-teal-400/50 shadow-md shadow-teal-500/5 scale-[1.02]' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 opacity-60'}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${isArchivist ? 'bg-teal-500 text-white shadow-lg shadow-teal-500/20' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'}`}>
                <Database className="w-4.5 h-4.5" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isArchivist ? 'text-teal-600 dark:text-teal-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                  2. Archivist
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">Fetches semantic context</span>
              </div>
            </div>

            {/* DIVERGENT */}
            <div className={`relative z-10 flex gap-4 p-3 rounded-2xl border transition-all duration-300 ${isDiverging ? 'bg-purple-500/10 border-purple-400/50 shadow-md shadow-purple-500/5 scale-[1.02]' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 opacity-60'}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${isDiverging ? 'bg-purple-500 text-white shadow-lg shadow-purple-500/20' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'}`}>
                <Brain className="w-4.5 h-4.5" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isDiverging ? 'text-purple-600 dark:text-purple-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                  3. Divergent
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">Brainstorms alternatives</span>
              </div>
            </div>

            {/* ENGINEER */}
            <div className={`relative z-10 flex gap-4 p-3 rounded-2xl border transition-all duration-300 ${isStructuring ? 'bg-blue-500/10 border-blue-400/50 shadow-md shadow-blue-500/5 scale-[1.02]' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 opacity-60'}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${isStructuring ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'}`}>
                <Code className="w-4.5 h-4.5" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isStructuring ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                  4. Architect
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">Structures architecture</span>
              </div>
            </div>

            {/* CONTRARIAN */}
            <div className={`relative z-10 flex gap-4 p-3 rounded-2xl border transition-all duration-300 ${isDebating ? 'bg-rose-500/10 border-rose-400/50 shadow-md shadow-rose-500/5 scale-[1.02]' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 opacity-60'}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${isDebating ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'}`}>
                <ShieldAlert className="w-4.5 h-4.5" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isDebating ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                  5. Red Team
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">Attacks vulnerabilities</span>
              </div>
            </div>

            {/* EXECUTIVE */}
            <div className={`relative z-10 flex gap-4 p-3 rounded-2xl border transition-all duration-300 ${isExecutive ? 'bg-emerald-500/10 border-emerald-400/50 shadow-md shadow-emerald-500/5 scale-[1.02]' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 opacity-60'}`}>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 ${isExecutive ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'}`}>
                <CheckCircle className="w-4.5 h-4.5" />
              </div>
              <div className="flex flex-col">
                <span className={`text-xs font-bold ${isExecutive ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500 dark:text-zinc-400'}`}>
                  6. Executive
                </span>
                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-0.5">Decides & Synthesizes</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── MEMORY GRAPH TAGS ── */}
        <div className="border-t border-zinc-100 dark:border-zinc-900 pt-6 mt-4">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-indigo-500" />
            <h2 className="text-xs font-extrabold tracking-wider text-zinc-400 dark:text-zinc-500 uppercase">Memory Graph</h2>
          </div>
          
          <div className="flex flex-wrap gap-1.5">
            {nodes.length > 0 ? nodes.slice(0, 30).map(node => (
              <span 
                key={node.id} 
                className="group flex items-center text-[10px] bg-zinc-100 dark:bg-zinc-900/50 text-zinc-600 dark:text-zinc-400 px-3 py-1 rounded-full font-mono break-all border border-zinc-200/50 dark:border-zinc-800/50 transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-default"
              >
                #{node.label}
                <button 
                  onClick={() => handleDeleteNode(node.id)}
                  className="opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity ml-1.5 focus:outline-none text-xs"
                  title="Delete memory entity"
                >
                  ×
                </button>
              </span>
            )) : (
              <div className="text-xs text-zinc-400 dark:text-zinc-600 italic border border-dashed border-zinc-200 dark:border-zinc-800 p-4 text-center rounded-xl w-full">
                Memory graph empty.
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
