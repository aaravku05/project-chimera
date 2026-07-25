import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { useCognitionStream } from '../hooks/useCognitionStream';
import { MindView } from './MindView';
import { Sidebar } from './Sidebar';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { 
  Shield, LogOut, Eraser, Brain, Copy, Download, Menu, Cpu, Sun, Moon, 
  Send, Sparkles, AlertCircle, RefreshCw, ArrowDown, CheckCircle2,
  Wrench, Palette, Zap, Info, X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus, vs } from 'react-syntax-highlighter/dist/esm/styles/prism';
import toast, { Toaster } from 'react-hot-toast';

const STARTER_CHIPS = [
  {
    icon: '⚡',
    title: 'System Architecture',
    desc: 'Design a microservices backend with distributed caching & rate limiting',
    prompt: 'Design a high-concurrency microservices architecture with distributed caching and rate limiting.',
    mode: 'technical',
  },
  {
    icon: '🚀',
    title: 'Divergent Strategy',
    desc: 'Brainstorm product positioning for a novel Web3 AI infrastructure app',
    prompt: 'Brainstorm an aggressive, highly memorable Web3 AI product positioning strategy.',
    mode: 'creative',
  },
  {
    icon: '📚',
    title: 'Physics Study Mnemonic',
    desc: 'Write a funny narrative story for JEE mechanics & circular motion formulas',
    prompt: 'Write a funny narrative story to help me memorize key JEE mechanics and circular motion physics formulas.',
    mode: 'creative',
  },
  {
    icon: '🛡️',
    title: 'Red Team Audit',
    desc: 'Pressure test an authentication flow for race conditions and vulnerabilities',
    prompt: 'Conduct a Red Team security audit on an OAuth2 JWT authentication flow to find race conditions and edge cases.',
    mode: 'technical',
  },
];

const PIPELINE_STEPS = [
  { 
    id: 'ARCHIVIST', 
    label: 'Archivist', 
    desc: 'Memory Context', 
    keyword: 'ARCHIVIST',
    model: 'SQLite Graph Engine',
    temp: 'N/A',
    mission: 'Queries local SQLite memory graph for associative concept leaps from past chat sessions.',
  },
  { 
    id: 'PRINCIPAL', 
    label: 'Principal', 
    desc: 'Meta-Reasoning', 
    keyword: 'PRINCIPAL',
    model: 'gemini-flash-lite-latest',
    temp: '0.2 (Tech) / 0.4 (Creative)',
    mission: 'Analyzes user objective and reframes it into an un-biased, structured mission statement.',
  },
  { 
    id: 'DIVERGENT', 
    label: 'Divergent', 
    desc: 'Brainstorming', 
    keyword: 'DIVERGENT',
    model: 'gemini-flash-lite-latest',
    temp: '0.5 (Tech) / 0.99 (Creative)',
    mission: 'Explores tangential cross-domain concepts and generates multiple alternative approaches.',
  },
  { 
    id: 'ENGINEERING', 
    label: 'Architect', 
    desc: 'Structuring', 
    keyword: 'ENGINEERING',
    model: 'gemini-flash-lite-latest',
    temp: '0.1 (Tech) / 0.4 (Creative)',
    mission: 'Distills divergent ideas into structured technical blueprints or polished narrative scenes.',
  },
  { 
    id: 'CONTRARIAN', 
    label: 'Red Team', 
    desc: 'Critique', 
    keyword: 'CONTRARIAN',
    model: 'gemini-flash-lite-latest',
    temp: '0.3 (Tech) / 0.7 (Creative)',
    mission: 'Pressure-tests proposed architecture for fatal vulnerabilities, race conditions, or factual errors.',
  },
  { 
    id: 'EXECUTIVE', 
    label: 'Executive', 
    desc: 'Synthesis', 
    keyword: 'EXECUTIVE',
    model: 'gemini-flash-lite-latest',
    temp: '0.2 (Tech) / 0.5 (Creative)',
    mission: 'Evaluates node arguments and synthesizes the final, polished executive response.',
  },
];

export const ChatConsole: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMindViewOpen, setIsMindViewOpen] = useState(false);
  const [input, setInput] = useState('');
  const [useGlobalMemory, setUseGlobalMemory] = useState(true);
  const [selectedMode, setSelectedMode] = useState<'auto' | 'technical' | 'creative'>('auto');
  const [selectedStepModal, setSelectedStepModal] = useState<typeof PIPELINE_STEPS[0] | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const { messages, phase, resolvedMode, markdown, isProcessing, streamPrompt, clearMessages } = useCognitionStream();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [elapsedSec, setElapsedSec] = useState(0);

  // Live real-time response latency timer
  useEffect(() => {
    let interval: any;
    if (isProcessing) {
      setElapsedSec(0);
      const start = Date.now();
      interval = setInterval(() => {
        setElapsedSec(parseFloat(((Date.now() - start) / 1000).toFixed(1)));
      }, 100);
    }
    return () => clearInterval(interval);
  }, [isProcessing]);

  // Auto-scroll to bottom safely during streaming
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTo({
        top: chatContainerRef.current.scrollHeight,
        behavior,
      });
    }
  };

  useEffect(() => {
    if (isProcessing || markdown || messages.length > 0) {
      scrollToBottom('smooth');
    }
  }, [messages, markdown, isProcessing, phase]);

  const handleScroll = () => {
    if (!chatContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatContainerRef.current;
    const isFarFromBottom = scrollHeight - scrollTop - clientHeight > 150;
    setShowScrollBottom(isFarFromBottom);
  };

  const handlePromptSubmit = (promptText: string, modeOverride?: 'auto' | 'technical' | 'creative') => {
    if (!promptText.trim() || isProcessing) return;
    const modeToUse = modeOverride || selectedMode;
    streamPrompt(promptText.trim(), useGlobalMemory, modeToUse);
    setInput('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handlePromptSubmit(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handlePromptSubmit(input);
    }
  };

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content);
    toast.success('Copied to clipboard!', {
      style: {
        background: theme === 'dark' ? '#18181b' : '#ffffff',
        color: theme === 'dark' ? '#f4f4f5' : '#18181b',
        border: `1px solid ${theme === 'dark' ? '#27272a' : '#e4e4e7'}`,
        fontFamily: 'sans-serif',
        fontSize: '12px'
      }
    });
  };

  const handleExport = (content: string, index: number) => {
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chimera_synthesis_${index + 1}.md`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported to Markdown file', {
      style: {
        background: theme === 'dark' ? '#18181b' : '#ffffff',
        color: theme === 'dark' ? '#f4f4f5' : '#18181b',
        border: `1px solid ${theme === 'dark' ? '#27272a' : '#e4e4e7'}`,
        fontFamily: 'sans-serif',
        fontSize: '12px'
      }
    });
  };

  // Determine current active pipeline index
  const getActiveStepIndex = () => {
    if (!isProcessing && phase !== 'COMPLETED') return -1;
    if (phase.includes('ARCHIVIST') || phase === 'INITIALIZING') return 0;
    if (phase.includes('PRINCIPAL')) return 1;
    if (phase.includes('DIVERGENT')) return 2;
    if (phase.includes('ENGINEERING')) return 3;
    if (phase.includes('CONTRARIAN')) return 4;
    if (phase.includes('EXECUTIVE')) return 5;
    if (phase === 'COMPLETED') return 6;
    return 0;
  };

  const activeStepIdx = getActiveStepIndex();

  return (
    <div className="h-screen w-screen flex bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-100 font-sans antialiased overflow-hidden relative transition-colors duration-300">
      <Toaster position="top-right" />
      
      {/* Background Gradients */}
      <div className="absolute top-[-15%] left-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-pink-300 via-purple-300 to-indigo-400 dark:from-indigo-900/20 dark:to-purple-900/20 blur-[120px] pointer-events-none mix-blend-multiply dark:mix-blend-normal opacity-70 dark:opacity-100"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-tl from-yellow-200 via-emerald-300 to-teal-400 dark:from-emerald-900/10 dark:to-teal-900/10 blur-[120px] pointer-events-none mix-blend-multiply dark:mix-blend-normal opacity-60 dark:opacity-100 animate-pulse" style={{ animationDuration: '8s' }}></div>

      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      
      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 p-4 md:p-6 relative h-screen bg-white/30 dark:bg-zinc-950/40 backdrop-blur-3xl z-10">
        
        {/* Glassmorphic Header */}
        <header className="flex-shrink-0 w-full max-w-5xl mx-auto mb-2.5 bg-white/75 dark:bg-zinc-900/75 border border-white/60 dark:border-zinc-800/60 backdrop-blur-xl px-4 py-2.5 rounded-2xl shadow-lg shadow-indigo-500/5 transition-all duration-300">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <button 
                onClick={() => setIsSidebarOpen(true)}
                className="md:hidden p-1.5 text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                title="Open Sidebar"
              >
                <Menu className="w-4.5 h-4.5" />
              </button>
              
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 animate-pulse shadow-[0_0_10px_rgba(99,102,241,0.7)]" />
                  <h1 className="text-base md:text-lg font-extrabold tracking-tight bg-gradient-to-r from-zinc-900 via-zinc-800 to-indigo-900 dark:from-zinc-100 dark:via-zinc-200 dark:to-indigo-300 bg-clip-text text-transparent uppercase">Chimera</h1>
                </div>
                <p className="text-[9px] text-zinc-400 dark:text-zinc-500 font-medium tracking-widest uppercase">Cognition Engine</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              {user?.role === 'admin' && (
                <button 
                  onClick={() => navigate('/admin')}
                  className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors bg-white/60 dark:bg-zinc-850/60 px-3 py-1.5 rounded-xl border border-white/40 dark:border-zinc-700/50 text-xs font-semibold backdrop-blur-md shadow-2xs"
                >
                  <Shield className="w-3.5 h-3.5 text-indigo-500" /> <span className="hidden sm:inline">Admin</span>
                </button>
              )}
              
              {messages.length > 0 && (
                <button 
                  onClick={clearMessages}
                  className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300 hover:text-red-500 transition-colors bg-white/60 dark:bg-zinc-850/60 px-3 py-1.5 rounded-xl border border-white/40 dark:border-zinc-700/50 text-xs font-semibold backdrop-blur-md shadow-2xs"
                  title="Clear conversation"
                >
                  <Eraser className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Clear</span>
                </button>
              )}

              <button
                onClick={toggleTheme}
                className="p-2 text-zinc-600 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-white/40 dark:border-zinc-800/60 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-md transition-all shadow-2xs"
                title="Toggle Theme"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              
              <button 
                onClick={logout}
                className="p-2 text-zinc-600 hover:text-red-500 dark:text-zinc-400 dark:hover:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/20 border border-white/40 dark:border-zinc-800/60 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-md transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
              
              <button 
                onClick={() => setIsMindViewOpen(true)}
                className="md:hidden p-2 text-zinc-600 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-white/40 dark:border-zinc-800/60 bg-white/70 dark:bg-zinc-900/70 backdrop-blur-md transition-colors"
                title="Mind Telemetry"
              >
                <Cpu className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="w-full max-w-5xl mx-auto flex flex-col gap-2.5 grow min-h-0 relative">
          
          {/* Glassmorphic Stepper Bar + Explicit Auto Mode Classification Display */}
          <div className="w-full bg-white/75 dark:bg-zinc-900/75 border border-white/50 dark:border-zinc-800/60 backdrop-blur-xl px-3.5 py-2 rounded-2xl shadow-md shadow-indigo-500/5">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-extrabold uppercase tracking-widest text-zinc-400 dark:text-zinc-500">Pipeline</span>
                
                {/* Auto Mode: Explicitly display classified mode when resolved */}
                {selectedMode === 'auto' && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/50 text-[10px] font-bold">
                    <Zap className="w-3 h-3 text-indigo-500 animate-pulse" />
                    <span>Auto</span>
                    {resolvedMode ? (
                      <span className="font-mono text-zinc-800 dark:text-zinc-200 font-extrabold ml-1">
                        (Resolved: {resolvedMode === 'technical' ? '🛠️ Technical' : '🎨 Creative'})
                      </span>
                    ) : (
                      <span className="text-zinc-400 italic ml-1 text-[9px]">(Classifier Ready)</span>
                    )}
                  </span>
                )}

                {/* Manual Technical Override */}
                {selectedMode === 'technical' && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50 text-[10px] font-bold">
                    <Wrench className="w-3 h-3" /> Technical Mode (Override)
                  </span>
                )}

                {/* Manual Creative Override */}
                {selectedMode === 'creative' && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-900/50 text-[10px] font-bold">
                    <Palette className="w-3 h-3" /> Creative Mode (Override)
                  </span>
                )}
              </div>

              {/* Theme-Adaptive Mode Selector Pill Buttons */}
              <div className="flex items-center gap-1 bg-zinc-100/80 dark:bg-zinc-900/90 p-1 rounded-xl border border-zinc-200/60 dark:border-zinc-800/80 backdrop-blur-md">
                <button
                  onClick={() => setSelectedMode('auto')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    selectedMode === 'auto'
                      ? 'bg-white dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 shadow-xs border border-zinc-200/80 dark:border-zinc-700/80'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50'
                  }`}
                  title="Auto Mode: AI classifies technical vs creative automatically"
                >
                  ⚡ Auto
                </button>
                <button
                  onClick={() => setSelectedMode('technical')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    selectedMode === 'technical'
                      ? 'bg-blue-600 dark:bg-blue-500 text-white shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50'
                  }`}
                  title="Force Technical Mode: Architect blueprints, algorithms & code"
                >
                  🛠️ Technical
                </button>
                <button
                  onClick={() => setSelectedMode('creative')}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                    selectedMode === 'creative'
                      ? 'bg-purple-600 dark:bg-purple-500 text-white shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50'
                  }`}
                  title="Force Creative Mode: Stories, mnemonics, narratives & brainstorming"
                >
                  🎨 Creative
                </button>
              </div>
            </div>

            {/* Decluttered Stepper Nodes (Compact for 14-inch screens) */}
            <div className="flex items-center justify-between gap-1 overflow-x-auto custom-scrollbar py-0.5">
              {PIPELINE_STEPS.map((step, idx) => {
                const isActive = activeStepIdx === idx;
                const isPassed = activeStepIdx > idx;

                return (
                  <div key={step.id} className="flex items-center gap-1 flex-1 min-w-[85px]">
                    <button
                      onClick={() => setSelectedStepModal(step)}
                      className={`group flex items-center gap-1.5 px-2 py-1 rounded-xl border text-[11px] font-semibold transition-all duration-200 w-full text-left cursor-pointer hover:scale-[1.02] ${
                        isActive 
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-500/20' 
                          : isPassed 
                            ? 'bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-900/40' 
                            : 'bg-zinc-50/60 dark:bg-zinc-900/60 text-zinc-400 dark:text-zinc-600 border-zinc-200/50 dark:border-zinc-800/50'
                      }`}
                    >
                      {isActive ? (
                        <RefreshCw className="w-3 h-3 animate-spin text-white flex-shrink-0" />
                      ) : isPassed ? (
                        <CheckCircle2 className="w-3 h-3 text-indigo-500 flex-shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700 flex-shrink-0" />
                      )}
                      <div className="flex flex-col truncate">
                        <span className="truncate leading-none text-[10px] md:text-xs font-bold">{step.label}</span>
                        <span className={`text-[8px] truncate mt-0.5 font-normal hidden xl:inline ${isActive ? 'text-indigo-100' : 'text-zinc-400 dark:text-zinc-500'}`}>{step.desc}</span>
                      </div>
                    </button>
                    {idx < PIPELINE_STEPS.length - 1 && (
                      <span className="text-zinc-300 dark:text-zinc-700 text-[10px] flex-shrink-0">›</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Interactive Chat Board */}
          <div 
            ref={chatContainerRef} 
            onScroll={handleScroll}
            className="grow overflow-y-auto flex flex-col gap-5 mb-2 custom-scrollbar pr-2 py-2 relative"
          >
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex flex-col w-full ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                {msg.role === 'user' ? (
                  <div className="bg-gradient-to-tr from-indigo-600 to-violet-600 text-white rounded-3xl rounded-tr-xs px-5 py-3.5 max-w-[80%] text-sm font-medium shadow-md shadow-indigo-500/10 leading-relaxed whitespace-pre-wrap">
                    {msg.content}
                  </div>
                ) : (
                  <div className="w-full bg-white/80 dark:bg-zinc-900/80 border border-white/50 dark:border-zinc-800/60 backdrop-blur-xl rounded-3xl p-5 md:p-6 shadow-lg shadow-indigo-500/5 relative group transition-all duration-300">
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

                    <div className="prose dark:prose-invert prose-indigo max-w-none text-zinc-700 dark:text-zinc-300 text-sm md:text-base leading-relaxed font-sans">
                      <ReactMarkdown
                        components={{
                          code(props) {
                            const {children, className, node: _node, ref: _ref, ...rest} = props
                            const match = /language-(\w+)/.exec(className || '')
                            const codeContent = String(children).replace(/\n$/, '');
                            return match ? (
                              <div className="my-3 rounded-xl overflow-hidden border border-zinc-200/80 dark:border-zinc-800/80 shadow-xs">
                                <div className="flex items-center justify-between px-4 py-2 bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200/60 dark:border-zinc-800/60 text-xs text-zinc-500 font-mono">
                                  <span className="uppercase text-[11px] tracking-wider font-semibold">{match[1]}</span>
                                  <button
                                    onClick={() => handleCopy(codeContent)}
                                    className="flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                                  >
                                    <Copy className="w-3 h-3" /> Copy
                                  </button>
                                </div>
                                <SyntaxHighlighter
                                  {...rest}
                                  PreTag="div"
                                  language={match[1]}
                                  style={theme === 'dark' ? vscDarkPlus : vs}
                                  className="!bg-zinc-50 dark:!bg-zinc-950 !m-0 !p-4 font-mono text-xs md:text-sm"
                                >
                                  {codeContent}
                                </SyntaxHighlighter>
                              </div>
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
            
            {/* Streaming Active Box */}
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
                            className="rounded-xl !bg-zinc-50 dark:!bg-zinc-950 !mt-2 !mb-2 border border-zinc-200/60 dark:border-zinc-800/60 !p-4 font-mono text-xs md:text-sm"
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

            {/* Skeleton Loader during initial stage */}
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

            {/* Starter Chips Empty State */}
            {messages.length === 0 && !isProcessing && phase !== 'ERROR' && (
              <div className="flex flex-col items-center justify-center py-6 md:py-8 my-auto">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-3 animate-bounce">
                  <Sparkles className="w-7 h-7 text-white" />
                </div>
                <h2 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight">Chimera Cognition OS</h2>
                <p className="text-xs md:text-sm text-zinc-500 dark:text-zinc-400 max-w-md text-center mt-1 mb-6">
                  Multi-agent cognitive engine. Select a starter prompt or type your objective.
                </p>

                {/* Grid of Starter Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full max-w-2xl px-2">
                  {STARTER_CHIPS.map((chip, idx) => (
                    <button
                      key={idx}
                      onClick={() => handlePromptSubmit(chip.prompt, chip.mode as any)}
                      className="group text-left p-4 rounded-2xl bg-white/80 dark:bg-zinc-900/80 border border-zinc-200/80 dark:border-zinc-800/80 hover:border-indigo-500 dark:hover:border-indigo-500 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col gap-1.5 cursor-pointer backdrop-blur-sm hover:-translate-y-0.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{chip.icon}</span>
                          <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{chip.title}</span>
                        </div>
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          chip.mode === 'technical' 
                            ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/40' 
                            : 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-900/40'
                        }`}>
                          {chip.mode}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">{chip.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Error Message */}
            {phase === 'ERROR' && (
              <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 p-4 rounded-2xl text-red-700 dark:text-red-400 text-sm flex items-start gap-2">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <div>
                  <span className="font-bold uppercase tracking-wider">Engine Halt:</span> Something went wrong. Please check your prompt or network connection and try again.
                </div>
              </div>
            )}
          </div>

          {/* Floating Scroll to Bottom Button */}
          {showScrollBottom && (
            <button
              onClick={() => scrollToBottom('smooth')}
              className="absolute bottom-24 right-6 p-2.5 bg-indigo-600 text-white rounded-full shadow-lg hover:bg-indigo-700 transition-all z-20 animate-fade-in"
              title="Scroll to bottom"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
          )}

          {/* Prompt Form Entry */}
          <form onSubmit={handleSubmit} className="relative pb-2 pt-1">
            <div className="bg-white/80 dark:bg-zinc-900/80 border border-white/60 dark:border-zinc-800/70 rounded-2xl shadow-xl backdrop-blur-2xl focus-within:border-indigo-500 dark:focus-within:border-indigo-500 p-2.5 transition-all duration-300">
              <div className="flex items-end gap-2">
                <textarea 
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isProcessing}
                  rows={1}
                  placeholder="Ask Chimera to architect, brainstorm, write, or audit anything..."
                  className="grow bg-transparent text-sm text-zinc-900 dark:text-zinc-100 pl-4 py-2.5 focus:outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-500 resize-none max-h-32 min-h-[40px]"
                />
                
                {/* Global Knowledge Toggle */}
                <button 
                  type="button"
                  onClick={() => setUseGlobalMemory(!useGlobalMemory)}
                  className={`p-2.5 rounded-xl border transition-all flex items-center justify-center flex-shrink-0 ${useGlobalMemory ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/40' : 'bg-transparent text-zinc-400 dark:text-zinc-600 border-zinc-200 dark:border-zinc-800'}`}
                  title={useGlobalMemory ? "Cross-session memory enabled" : "Temporary sandbox session"}
                  disabled={isProcessing}
                >
                  <Brain className="w-4 h-4" />
                </button>

                {/* Send Button */}
                <button 
                  type="submit" 
                  disabled={isProcessing || !input.trim()}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-zinc-100 dark:disabled:bg-zinc-800 disabled:text-zinc-400 p-2.5 rounded-xl transition-all shadow-md shadow-indigo-600/10 cursor-pointer disabled:cursor-not-allowed flex-shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              
              <div className="flex items-center justify-between px-4 pt-1.5 pb-0.5 text-[10px] text-zinc-400 dark:text-zinc-500 font-mono">
                <span className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Gemini Flash Lite • 6 Agent Pipeline</span>
                  {isProcessing && (
                    <span className="text-indigo-600 dark:text-indigo-400 font-extrabold font-mono ml-1">
                      ⏱️ {elapsedSec.toFixed(1)}s
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-2">
                  <span>{useGlobalMemory ? '🧠 Memory Active' : '⚡ Sandbox Mode'}</span>
                  <span>• Mode: <strong className="uppercase">{selectedMode}</strong></span>
                </span>
              </div>
            </div>
          </form>
        </main>
      </div>

      {/* Agent Telemetry Step Inspector Modal */}
      {selectedStepModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-6 shadow-2xl w-full max-w-md font-sans relative">
            <button 
              onClick={() => setSelectedStepModal(null)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/60 dark:border-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold">
                <Info className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">{selectedStepModal.label} Node</h3>
                <span className="text-xs text-zinc-400 dark:text-zinc-500 font-mono">{selectedStepModal.desc}</span>
              </div>
            </div>

            <div className="space-y-3 text-xs mb-6">
              <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 flex items-center justify-between">
                <span className="text-zinc-400 font-semibold uppercase text-[10px]">Model Assignment</span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">{selectedStepModal.model}</span>
              </div>

              <div className="p-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60 flex items-center justify-between">
                <span className="text-zinc-400 font-semibold uppercase text-[10px]">Temperature</span>
                <span className="font-mono font-bold text-zinc-800 dark:text-zinc-200">{selectedStepModal.temp}</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/60 dark:border-zinc-800/60">
                <span className="text-zinc-400 font-semibold uppercase text-[10px] block mb-1">Node Mission</span>
                <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed font-sans">{selectedStepModal.mission}</p>
              </div>
            </div>

            <button
              onClick={() => setSelectedStepModal(null)}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition-colors"
            >
              Close Telemetry
            </button>
          </div>
        </div>
      )}

      {/* Mind View Sidebar */}
      <MindView currentPhase={phase} resolvedMode={resolvedMode} isOpen={isMindViewOpen} onClose={() => setIsMindViewOpen(false)} />
    </div>
  );
};
