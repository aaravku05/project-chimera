import React, { useState, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { useCognitionStream } from '../hooks/useCognitionStream';
import { MindView } from './MindView';
import { useAuth } from '../contexts/AuthContext';
import { Shield, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const ChatConsole: React.FC = () => {
  const [input, setInput] = useState('');
  const { phase, markdown, isProcessing, streamPrompt } = useCognitionStream();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;
    streamPrompt(input.trim());
    setInput('');
  };

  const getPhaseDisplay = () => {
    switch(phase) {
      case 'DIVERGENT_EXPLORATION': return '>> [MODULE 1] EXPLORING DIVERGENT ASSOCIATIONS...';
      case 'ENGINEERING_STRUCTURING': return '>> [MODULE 2] STRUCTURING SYSTEM ARCHITECTURE...';
      case 'CONTRARIAN_DEBATE': return '>> [MODULE 3] RED TEAM ADVERSARIAL ATTACK...';
      case 'EXECUTIVE_SYNTHESIS': return '>> [MODULE 4] EXECUTIVE SYNTHESIS (STREAMING)...';
      case 'COMPLETED': return '>> TASK COMPLETED SUCCESSFULLY.';
      case 'ERROR': return '>> SYSTEM ERROR ENCOUNTERED.';
      default: return '>> SYSTEM IDLE. AWAITING DIRECTIVE.';
    }
  };

  return (
    <div className="min-h-screen flex bg-zinc-950 text-emerald-400 font-mono antialiased overflow-hidden">
      {/* Main Chat Interface */}
      <div className="flex-1 flex flex-col min-w-0 bg-zinc-950 p-6 relative overflow-y-auto">
        <header className="w-full max-w-4xl mb-8 border-b border-zinc-800 pb-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold tracking-widest uppercase text-emerald-500">Project Chimera</h1>
              <p className="text-emerald-700 text-sm mt-1">AI Cognition Operating System // v0.2.0</p>
            </div>
            <div className="flex items-center gap-4">
              {user?.role === 'admin' && (
                <button 
                  onClick={() => navigate('/admin')}
                  className="flex items-center gap-2 text-zinc-400 hover:text-emerald-400 transition-colors bg-zinc-900 px-3 py-1.5 rounded-lg border border-zinc-800"
                >
                  <Shield className="w-4 h-4" /> Admin
                </button>
              )}
              <div className="text-zinc-500 font-mono text-sm">
                Logged in as <span className="text-emerald-500">{user?.username}</span>
              </div>
              <button 
                onClick={logout}
                className="text-zinc-500 hover:text-red-400 transition-colors"
                title="Disconnect"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        </header>

        <main className="w-full max-w-4xl flex flex-col gap-6 flex-grow">
          
          {/* Status Window */}
          <div className="bg-zinc-900/50 border border-emerald-800/30 p-4 rounded-md shadow-[0_0_15px_rgba(16,185,129,0.05)]">
            <div className="flex items-center gap-3 text-sm">
              <div className={`w-2 h-2 rounded-full ${isProcessing ? 'bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.8)]' : 'bg-emerald-900'}`}></div>
              <span className="opacity-90 uppercase font-semibold text-emerald-400/90">{getPhaseDisplay()}</span>
            </div>
          </div>

          {/* Markdown Output Area */}
          {markdown && (
            <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-md shadow-lg flex-grow overflow-y-auto prose prose-invert prose-emerald max-w-none">
              <ReactMarkdown>{markdown}</ReactMarkdown>
            </div>
          )}

          {/* Input Form */}
          <form onSubmit={handleSubmit} className="mt-auto relative pb-8 pt-4 flex gap-4">
            <div className="relative flex-grow">
              <div className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-emerald-600">$&gt;</div>
              <input 
                type="text" 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isProcessing}
                placeholder="Enter objective directive..."
                className="w-full bg-zinc-900 border border-zinc-800 text-emerald-400 pl-12 pr-4 py-4 rounded-md focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all disabled:opacity-50"
              />
            </div>
            
            {/* Execute Button */}
            <button 
              type="submit" 
              disabled={isProcessing || !input.trim()}
              className="bg-emerald-900/30 text-emerald-400 border border-emerald-800 hover:bg-emerald-800/50 hover:text-emerald-300 transition-colors px-8 rounded-md font-bold uppercase disabled:opacity-50 disabled:cursor-not-allowed tracking-widest"
            >
              Execute
            </button>
          </form>
        </main>
      </div>

      {/* Mind View Sidebar */}
      <MindView currentPhase={phase} />
    </div>
  );
};
