import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { useCognitionStream } from '../hooks/useCognitionStream';
import { MindView } from './MindView';
import { Sidebar } from './Sidebar';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { Shield, LogOut, Eraser, Brain, Copy, Download, Menu, Cpu, Sun, Moon, Send, Sparkles, AlertCircle, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus, vs } from 'react-syntax-highlighter/dist/esm/styles/prism';
import toast, { Toaster } from 'react-hot-toast';

export const ChatConsole: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMindViewOpen, setIsMindViewOpen] = useState(false);
  const [input, setInput] = useState('');
  const [useGlobalMemory, setUseGlobalMemory] = useState(true);
  const { messages, phase, markdown, isProcessing, streamPrompt, clearMessages } = useCognitionStream();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom safely (Disabled for UI review)
  useEffect(() => {
    // Disabled for UI styling review
  }, [messages, markdown, isProcessing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;
    streamPrompt(input.trim(), useGlobalMemory);
    setInput('');
  };

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.success('Copied output!', {
      style: {
        background: theme === 'dark' ? '#18181b' : '#ffffff',
        color: theme === 'dark' ? '#f4f4f5' : '#18181b',
        border: `1px solid ${theme === 'dark' ? '#27272a' : '#e4e4e7'}`,
        fontFamily: 'sans-serif'
      }
    });
  };

  const handleExport = (content: string, index: number) => {
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chimera_synthesis_${index}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported to Markdown file', {
      style: {
        background: theme === 'dark' ? '#18181b' : '#ffffff',
        color: theme === 'dark' ? '#f4f4f5' : '#18181b',
        border: `1px solid ${theme === 'dark' ? '#27272a' : '#e4e4e7'}`,
        fontFamily: 'sans-serif'
      }
    });
  };

  const getPhaseDisplay = () => {
    if (phase === 'COMPLETED') {
      return { text: 'Task compiled successfully', color: 'text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700' };
    }
    if (phase === 'ERROR') {
      return { text: 'Cognition engine halted due to error', color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50' };
    }
    if (phase.startsWith('PRINCIPAL_ANALYSIS')) {
      return { text: 'Principal phase active: Reframing objective', color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50' };
    }
    if (phase.startsWith('ARCHIVIST_RETRIEVAL')) {
      return { text: 'Archivist phase active: Fetching semantic context', color: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900/50' };
    }
    if (phase.startsWith('DIVERGENT_EXPLORATION')) {
      return { text: 'Divergent phase active: Expanding associations', color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/50' };
    }
    if (phase.startsWith('ENGINEERING_STRUCTURING')) {
      return { text: 'Engineering phase active: Structuring architecture', color: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50' };
    }
    if (phase.startsWith('CONTRARIAN_DEBATE')) {
      return { text: 'Contrarian phase active: Red Team critique', color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50' };
    }
    if (phase.startsWith('EXECUTIVE_EVALUATION')) {
      return { text: 'Executive phase active: Evaluating routing', color: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/50' };
    }
    if (phase.startsWith('EXECUTIVE_SYNTHESIS')) {
      return { text: 'Synthesis phase active: Formulating solution', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50' };
    }
    return { text: 'Cognition System Idle // Awaiting direct directives', color: 'text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800' };
  };

  const status = getPhaseDisplay();

  return (
    <div className="h-screen w-screen flex bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-100 font-sans antialiased overflow-hidden relative transition-colors duration-300">
      <Toaster position="top-right" />
      
      {/* Aesthetic Playful & Vibrant Background Elements (Light Mode dominant) */}
      <div className="absolute top-[-15%] left-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-pink-300 via-purple-300 to-indigo-400 dark:from-indigo-900/20 dark:to-purple-900/20 blur-[120px] pointer-events-none mix-blend-multiply dark:mix-blend-normal opacity-70 dark:opacity-100"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-tl from-yellow-200 via-emerald-300 to-teal-400 dark:from-emerald-900/10 dark:to-teal-900/10 blur-[120px] pointer-events-none mix-blend-multiply dark:mix-blend-normal opacity-60 dark:opacity-100 animate-pulse" style={{ animationDuration: '8s' }}></div>
      <div className="absolute top-[30%] left-[20%] w-[40%] h-[40%] rounded-full bg-gradient-to-tr from-cyan-200 to-blue-300 dark:bg-transparent blur-[120px] pointer-events-none mix-blend-multiply dark:mix-blend-normal opacity-50 dark:opacity-0 animate-pulse" style={{ animationDuration: '10s' }}></div>

      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      
      {/* Main Work Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 p-4 md:p-6 relative h-screen bg-white/30 dark:bg-zinc-950/40 backdrop-blur-3xl z-10">
        
        {/* Sleek Minimalist Header - Added shrink-0 to prevent cutoff */}
        <header className="flex-shrink-0 w-full max-w-5xl mx-auto mb-6 bg-white/80 dark:bg-zinc-900/70 border border-white dark:border-zinc-800/50 backdrop-blur-md px-6 py-4 rounded-2xl shadow-xl shadow-indigo-500/5 dark:shadow-sm transition-all duration-300">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              {/* Mobile Sidebar Toggle */}
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="md:hidden p-2 text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                title="Open Sidebar"
              >
                <Menu className="w-5 h-5" />
              </button>
              
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 animate-pulse shadow-[0_0_8px_rgba(99,102,241,0.6)]" />
                  <h1 className="text-lg md:text-xl font-extrabold tracking-tight bg-gradient-to-r from-zinc-900 via-zinc-800 to-indigo-900 dark:from-zinc-100 dark:via-zinc-300 dark:to-indigo-300 bg-clip-text text-transparent uppercase">Chimera</h1>
                </div>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-500 font-medium tracking-wider uppercase mt-0.5">Cognition System</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 md:gap-3">
              {/* Admin Button */}
              {user?.role === 'admin' && (
                <button 
                  onClick={() => navigate('/admin')}
                  className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors bg-white dark:bg-zinc-900 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold shadow-xs"
                >
                  <Shield className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Admin Panel</span>
                </button>
              )}
              
              {/* Clear Console */}
              {messages.length > 0 && (
                <button 
                  onClick={clearMessages}
                  className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300 hover:text-red-500 transition-colors bg-white dark:bg-zinc-900 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold shadow-xs"
                  title="Clear conversation"
                >
                  <Eraser className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Clear</span>
                </button>
              )}

              {/* Theme Toggle */}
              <button
                onClick={toggleTheme}
                className="p-2 text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/50 dark:border-zinc-800/50 bg-white dark:bg-zinc-900 transition-all shadow-xs"
                title="Toggle Theme"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              
              {/* Disconnect */}
              <button 
                onClick={logout}
                className="p-2 text-zinc-500 hover:text-red-500 dark:text-zinc-400 dark:hover:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/20 border border-zinc-200/50 dark:border-zinc-800/50 bg-white dark:bg-zinc-900 transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
              
              {/* Mobile Status Bar Trigger */}
              <button 
                onClick={() => setIsMindViewOpen(true)}
                className="md:hidden p-2 text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/50 dark:border-zinc-800/50 bg-white dark:bg-zinc-900 transition-colors"
                title="Mind Status"
              >
                <Cpu className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="w-full max-w-5xl mx-auto flex flex-col gap-6 grow min-h-0">
          
          {/* Status Bar Widget */}
          <div className={`px-4 py-3 rounded-2xl flex items-center gap-3 text-xs font-semibold transition-all duration-300 shadow-xs ${status.color}`}>
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isProcessing ? 'bg-indigo-400' : 'bg-zinc-400'}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${isProcessing ? 'bg-indigo-500' : 'bg-zinc-500'}`}></span>
            </span>
            <span>{status.text}</span>
          </div>

          {/* Interactive Chat Board */}
          <div ref={chatContainerRef} className="grow overflow-y-auto flex flex-col gap-5 mb-4 custom-scrollbar pr-2 py-2">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col w-full ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                {/* User Message - Beautiful Chat Bubble */}
                {msg.role === 'user' ? (
                  <div className="bg-gradient-to-tr from-indigo-600 to-violet-600 text-white rounded-3xl rounded-tr-xs px-5 py-3.5 max-w-[80%] text-sm font-medium shadow-md shadow-indigo-500/10 leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </div>
                ) : (
                  /* Assistant Response - Modern Card Layout */
                  <div className="w-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80 rounded-3xl p-5 md:p-6 shadow-xs relative group transition-all duration-300">
                    
                    {/* Metadata Header for Agent Reply */}
                    <div className="flex justify-between items-center mb-4 pb-3 border-b border-zinc-100 dark:border-zinc-800/60">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-center">
                          <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        </div>
                        <span className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">Synthesis Engine</span>
                      </div>
                      
                      <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => handleCopy(msg.content)} 
                          className="p-1.5 bg-zinc-50 dark:bg-zinc-850 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-zinc-200/40 dark:border-zinc-800/40 transition-colors" 
                          title="Copy text"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleExport(msg.content, idx)} 
                          className="p-1.5 bg-zinc-50 dark:bg-zinc-850 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-zinc-200/40 dark:border-zinc-800/40 transition-colors" 
                          title="Export as document"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Markdown Body */}
                    <div className="prose dark:prose-invert prose-indigo max-w-none text-zinc-700 dark:text-zinc-300 text-sm md:text-base leading-relaxed font-sans">
                      <ReactMarkdown
                        components={{
                          code(props) {
                            const {children, className, node: _node, ref: _ref, ...rest} = props
                            const match = /language-(\w+)/.exec(className || '')
                            return match ? (
                              <SyntaxHighlighter
                                {...rest}
                                PreTag="div"
                                language={match[1]}
                                style={theme === 'dark' ? vscDarkPlus : vs}
                                className="rounded-xl !bg-zinc-50 dark:!bg-zinc-950 !mt-2 !mb-2 border border-zinc-200/60 dark:border-zinc-800/60 !p-4"
                              >
                                {String(children).replace(/\n$/, '')}
                              </SyntaxHighlighter>
                            ) : (
                              <code {...rest} className="bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-300 font-mono text-xs">
                                {children}
                              </code>
                            )
                          }
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}
              </div>
            ))}
            
            {/* Live Streaming Message Box */}
            {markdown && (
              <div className="w-full bg-white dark:bg-zinc-900 border border-indigo-200 dark:border-indigo-900/60 rounded-3xl p-5 md:p-6 shadow-md transition-all duration-300">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-zinc-100 dark:border-zinc-800/60">
                  <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-center">
                    <RefreshCw className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 animate-spin" />
                  </div>
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-500">Compiling Solution...</span>
                </div>
                
                <div className="prose dark:prose-invert prose-indigo max-w-none text-zinc-700 dark:text-zinc-300 text-sm md:text-base leading-relaxed font-sans">
                  <ReactMarkdown
                    components={{
                      code(props) {
                        const {children, className, node: _node, ref: _ref, ...rest} = props
                        const match = /language-(\w+)/.exec(className || '')
                        return match ? (
                          <SyntaxHighlighter
                            {...rest}
                            PreTag="div"
                            language={match[1]}
                            style={theme === 'dark' ? vscDarkPlus : vs}
                            className="rounded-xl !bg-zinc-50 dark:!bg-zinc-950 !mt-2 !mb-2 border border-zinc-200/60 dark:border-zinc-800/60 !p-4"
                          >
                            {String(children).replace(/\n$/, '')}
                          </SyntaxHighlighter>
                        ) : (
                          <code {...rest} className="bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-300 font-mono text-xs">
                            {children}
                          </code>
                        )
                      }
                    }}
                  >
                    {markdown}
                  </ReactMarkdown>
                  <span className="inline-block w-2.5 h-4 bg-indigo-500 dark:bg-indigo-400 animate-pulse ml-1 align-middle rounded-sm"></span>
                </div>
              </div>
            )}

            {/* Skeleton Loader during Initial Step */}
            {isProcessing && !markdown && (
              <div className="p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 w-full animate-pulse flex flex-col gap-4 shadow-sm">
                <div className="flex gap-2.5 mb-2">
                  <div className="h-6 w-6 bg-zinc-200 dark:bg-zinc-800 rounded-lg"></div>
                  <div className="h-5 bg-zinc-200 dark:bg-zinc-850 rounded-md w-1/4"></div>
                </div>
                <div className="h-4 bg-zinc-100 dark:bg-zinc-850/60 rounded w-3/4"></div>
                <div className="h-4 bg-zinc-100 dark:bg-zinc-850/60 rounded w-full"></div>
                <div className="h-4 bg-zinc-100 dark:bg-zinc-850/60 rounded w-5/6"></div>
              </div>
            )}

            {/* Empty Slate / Splash Screen */}
            {messages.length === 0 && !isProcessing && phase !== 'ERROR' && (
              <div className="flex flex-col items-center justify-center py-16 opacity-80 select-none">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-4 animate-bounce">
                  <Sparkles className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-xl font-extrabold text-zinc-900 dark:text-zinc-100">Welcome to Chimera Cognition</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm text-center mt-2">Enter an objective, issue, or startup directive below. The multi-agent pipeline will explore, structure, test, and compile your answer.</p>
              </div>
            )}

            {/* Errors */}
            {phase === 'ERROR' && (
              <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 p-4 rounded-2xl text-red-700 dark:text-red-400 text-sm flex items-start gap-2">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <div>
                  <span className="font-bold uppercase tracking-wider">Engine Halt:</span> Something went wrong. This could be an API rate limit or server network disruption. Please retry the execution.
                </div>
              </div>
            )}

            {/* Subtle Footer (hidden under fold until scroll) */}
            <div className={`${messages.length === 0 ? 'mt-[60vh]' : 'mt-16'} pb-4 text-center text-[10px] text-zinc-400/30 dark:text-zinc-650/30 tracking-widest font-semibold uppercase select-none`}>
              Founded by Aarav Kumar
            </div>
          </div>

          {/* Prompt Entry Box */}
          <form onSubmit={handleSubmit} className="relative pb-6 pt-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800/80 rounded-2xl shadow-lg hover:shadow-xl dark:shadow-2xl focus-within:border-indigo-500 dark:focus-within:border-indigo-500 p-2.5 transition-all duration-300">
              <div className="flex items-center gap-2">
                <input 
                  type="text" 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={isProcessing}
                  placeholder="Ask Chimera to build, audit or refine anything..."
                  className="grow bg-transparent text-sm text-zinc-900 dark:text-zinc-100 pl-4 py-3 focus:outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
                />
                
                {/* Global Knowledge Toggle */}
                <button 
                  type="button"
                  onClick={() => setUseGlobalMemory(!useGlobalMemory)}
                  className={`p-3 rounded-xl border transition-all flex items-center justify-center ${useGlobalMemory ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/40' : 'bg-transparent text-zinc-400 dark:text-zinc-600 border-zinc-200 dark:border-zinc-800'}`}
                  title={useGlobalMemory ? "Cross-session memory enabled" : "Temporary sandbox session"}
                  disabled={isProcessing}
                >
                  <Brain className="w-4 h-4" />
                </button>

                {/* Execute Arrow Button */}
                <button 
                  type="submit" 
                  disabled={isProcessing || !input.trim()}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-zinc-100 dark:disabled:bg-zinc-800 disabled:text-zinc-400 p-3 rounded-xl transition-all shadow-md shadow-indigo-600/10 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </form>
        </main>
      </div>

      {/* Mind View Sidebar */}
      <MindView currentPhase={phase} isOpen={isMindViewOpen} onClose={() => setIsMindViewOpen(false)} />
    </div>
  );
};
