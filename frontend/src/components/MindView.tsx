import { useEffect, useState, type FC } from 'react';
import type { CognitionPhase } from '../hooks/useCognitionStream';
import type { GraphNode } from '../types/domain';

interface MindViewProps {
  currentPhase: CognitionPhase;
}

export const MindView: FC<MindViewProps> = ({ currentPhase }) => {
  const [nodes, setNodes] = useState<GraphNode[]>([]);

  useEffect(() => {
    const fetchGraph = async () => {
      try {
        const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
        const token = localStorage.getItem('token');
        const res = await fetch(`${backendUrl}/api/memory/graph`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          // The backend returns { nodes, edges }
          setNodes(data.nodes);
        }
      } catch (e) {
        console.error("Failed to fetch memory graph", e);
      }
    };
    
    // Initial fetch
    fetchGraph();
    
    // Poll the SQLite graph every 5 seconds to show live node discovery
    const interval = setInterval(fetchGraph, 5000);
    return () => clearInterval(interval);
  }, []);

  // Map backend phases to our visual agent states based on the requirements
  const isExploring = currentPhase === 'DIVERGENT_EXPLORATION' || currentPhase === 'ENGINEERING_STRUCTURING';
  const isDebating = currentPhase === 'CONTRARIAN_DEBATE';
  const isSynthesizing = currentPhase === 'EXECUTIVE_SYNTHESIS';

  return (
    <aside className="w-80 border-l border-zinc-800 bg-zinc-950 p-6 flex flex-col h-full overflow-y-auto custom-scrollbar shadow-[-10px_0_20px_rgba(0,0,0,0.5)]">
      
      {/* ── AGENTS VISUALIZER ── */}
      <div className="mb-10">
        <h2 className="text-xs font-bold tracking-widest text-zinc-500 uppercase mb-4">Active Agents</h2>
        <div className="space-y-4">
          
          {/* ORCHESTRATOR */}
          <div className={`p-3 rounded transition-all duration-300 ${isSynthesizing ? 'bg-emerald-900/20 shadow-[0_0_15px_rgba(16,185,129,0.15)]' : 'bg-zinc-900/30'}`}>
            <div className="flex items-center justify-between mb-1">
              <span className={`text-xs font-bold text-emerald-400 ${isSynthesizing ? 'animate-pulse text-opacity-100' : 'text-opacity-70'}`}>
                ORCHESTRATOR
              </span>
              {isSynthesizing && <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
            </div>
            <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Executive Synthesis</div>
          </div>

          {/* ENGINEER */}
          <div className={`p-3 rounded transition-all duration-300 ${isExploring ? 'bg-blue-900/20 shadow-[0_0_15px_rgba(59,130,246,0.15)]' : 'bg-zinc-900/30'}`}>
            <div className="flex items-center justify-between mb-1">
              <span className={`text-xs font-bold text-blue-400 ${isExploring ? 'animate-pulse text-opacity-100' : 'text-opacity-70'}`}>
                ENGINEER
              </span>
              {isExploring && <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />}
            </div>
            <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Exploring & Structuring</div>
          </div>

          {/* CONTRARIAN */}
          <div className={`p-3 rounded transition-all duration-300 ${isDebating ? 'bg-red-900/20 shadow-[0_0_15px_rgba(239,68,68,0.15)]' : 'bg-zinc-900/30'}`}>
            <div className="flex items-center justify-between mb-1">
              <span className={`text-xs font-bold text-red-400 ${isDebating ? 'animate-pulse text-opacity-100' : 'text-opacity-70'}`}>
                CONTRARIAN
              </span>
              {isDebating && <div className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />}
            </div>
            <div className="text-[10px] text-zinc-500 uppercase tracking-wider">Adversarial Debate</div>
          </div>

        </div>
      </div>

      {/* ── MEMORY GRAPH TAGS ── */}
      <div>
        <h2 className="text-xs font-bold tracking-widest text-zinc-500 uppercase mb-4">Memory Graph</h2>
        <div className="flex flex-wrap gap-2">
          {nodes.length > 0 ? nodes.slice(0, 30).map(node => (
            <span 
              key={node.id} 
              className="text-[10px] bg-zinc-900/50 text-zinc-400 px-2.5 py-1 rounded font-mono break-words border-none transition-colors hover:text-emerald-400 hover:bg-zinc-800 cursor-default"
            >
              #{node.label}
            </span>
          )) : (
            <div className="text-xs text-zinc-700 italic border border-dashed border-zinc-800 p-4 text-center rounded-sm w-full">
              Graph is currently empty.
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
