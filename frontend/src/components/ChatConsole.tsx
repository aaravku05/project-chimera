import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { useCognitionStream } from '../hooks/useCognitionStream';
import { MindView } from './MindView';
import { Sidebar } from './Sidebar';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { 
  Shield, LogOut, Eraser, Brain, Copy, Download, Menu, Cpu, Sun, Moon, 
  Send, Sparkles, AlertCircle, RefreshCw, ArrowDown, CheckCircle2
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
  },
  {
    icon: '🚀',
    title: 'Divergent Strategy',
    desc: 'Brainstorm product positioning for a novel Web3 AI infrastructure app',
    prompt: 'Brainstorm an aggressive, highly memorable Web3 AI product positioning strategy.',
  },
  {
    icon: '📚',
    title: 'Physics Study Mnemonic',
    desc: 'Write a funny narrative story for JEE mechanics & circular motion formulas',
    prompt: 'Write a funny narrative story to help me memorize key JEE mechanics and circular motion physics formulas.',
  },
  {
    icon: '🛡️',
    title: 'Red Team Audit',
    desc: 'Pressure test an authentication flow for race conditions and vulnerabilities',
    prompt: 'Conduct a Red Team security audit on an OAuth2 JWT authentication flow to find race conditions and edge cases.',
  },
];

const PIPELINE_STEPS = [
  { id: 'ARCHIVIST', label: 'Archivist', desc: 'Memory Context', keyword: 'ARCHIVIST' },
  { id: 'PRINCIPAL', label: 'Principal', desc: 'Meta-Reasoning', keyword: 'PRINCIPAL' },
  { id: 'DIVERGENT', label: 'Divergent', desc: 'Brainstorming', keyword: 'DIVERGENT' },
  { id: 'ENGINEERING', label: 'Architect', desc: 'Structuring', keyword: 'ENGINEERING' },
  { id: 'CONTRARIAN', label: 'Red Team', desc: 'Critique', keyword: 'CONTRARIAN' },
  { id: 'EXECUTIVE', label: 'Executive', desc: 'Synthesis', keyword: 'EXECUTIVE' },
];

export const ChatConsole: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMindViewOpen, setIsMindViewOpen] = useState(false);
  const [input, setInput] = useState('');
  const [useGlobalMemory, setUseGlobalMemory] = useState(true);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const { messages, phase, markdown, isProcessing, streamPrompt, clearMessages } = useCognitionStream();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  const handlePromptSubmit = (promptText: string) => {
    if (!promptText.trim() || isProcessing) return;
    streamPrompt(promptText.trim(), useGlobalMemory);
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
    <div className="h-screen w-screen flex bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-sans antialiased overflow-hidden relative transition-colors duration-300">
      <Toaster position="top-right" />
      
      {/* Background Gradients */}
      <div className="absolute top-[-15%] left-[-10%] w-[60%] h-[60%] rounded-full bg-gradient-to-br from-pink-300 via-purple-300 to-indigo-400 dark:from-indigo-900/20 dark:to-purple-900/20 blur-[120px] pointer-events-none mix-blend-multiply dark:mix-blend-normal opacity-70 dark:opacity-100"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-gradient-to-tl from-yellow-200 via-emerald-300 to-teal-400 dark:from-emerald-900/10 dark:to-teal-900/10 blur-[120px] pointer-events-none mix-blend-multiply dark:mix-blend-normal opacity-60 dark:opacity-100 animate-pulse" style={{ animationDuration: '8s' }}></div>

      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      
      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 p-4 md:p-6 relative h-screen bg-white/30 dark:bg-zinc-950/40 backdrop-blur-3xl z-10">
        
        {/* Header */}
        <header className="flex-shrink-0 w-full max-w-5xl mx-auto mb-3.5 bg-white/80 dark:bg-zinc-900/80 border border-white dark:border-zinc-800/80 backdrop-blur-md px-6 py-3.5 rounded-2xl shadow-xl shadow-indigo-500/5 dark:shadow-sm transition-all duration-300">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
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
                  <h1 className="text-lg md:text-xl font-extrabold tracking-tight bg-gradient-to-r from-zinc-900 via-zinc-800 to-indigo-900 dark:from-zinc-100 dark:via-zinc-200 dark:to-indigo-300 bg-clip-text text-transparent uppercase">Chimera</h1>
                </div>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 font-medium tracking-wider uppercase mt-0.5">Cognition System</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 md:gap-3">
              {user?.role === 'admin' && (
                <button 
                  onClick={() => navigate('/admin')}
                  className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors bg-white dark:bg-zinc-900 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold shadow-xs"
                >
                  <Shield className="w-3.5 h-3.5 text-indigo-500" /> <span className="hidden sm:inline">Admin Panel</span>
                </button>
              )}
              
              {messages.length > 0 && (
                <button 
                  onClick={clearMessages}
                  className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-200 hover:text-red-500 transition-colors bg-white dark:bg-zinc-900 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold shadow-xs"
                  title="Clear conversation"
                >
                  <Eraser className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Clear</span>
                </button>
              )}

              <button
                onClick={toggleTheme}
                className="p-2 text-zinc-600 hover:text-indigo-600 dark:text-zinc-300 dark:hover:text-indigo-400 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/50 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 transition-all shadow-xs"
                title="Toggle Theme"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              
              {/* Mind View Sidebar Toggle (Desktop & Mobile) */}
              <button 
                onClick={() => setIsMindViewOpen(!isMindViewOpen)}
                className={`p-2 rounded-xl border transition-all flex items-center justify-center gap-1.5 text-xs font-bold ${
                  isMindViewOpen 
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/20' 
                    : 'text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800'
                }`}
                title={isMindViewOpen ? "Hide Mind View Sidebar" : "Show Mind View Sidebar"}
              >
                <Cpu className="w-4 h-4" /> <span className="hidden lg:inline text-[11px]">{isMindViewOpen ? 'Telemetry On' : 'Telemetry'}</span>
              </button>
              
              <button 
                onClick={logout}
                className="p-2 text-zinc-600 hover:text-red-500 dark:text-zinc-300 dark:hover:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/20 border border-zinc-200/50 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="w-full max-w-5xl mx-auto flex flex-col gap-3.5 grow min-h-0 relative">
          
          {/* Multi-Agent 6-Step Stepper Bar — Rendered ONLY when MindView Sidebar is closed for maximum vertical space! */}
          {!isMindViewOpen && (
            <div className="w-full bg-white/80 dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800/80 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-xs transition-all">
              <div className="flex items-center justify-between gap-1.5 overflow-x-auto custom-scrollbar py-0.5">
                {PIPELINE_STEPS.map((step, idx) => {
                  const isActive = activeStepIdx === idx;
                  const isPassed = activeStepIdx > idx;

                  return (
                    <div key={step.id} className="flex items-center gap-1.5 flex-1 min-w-[105px]">
                      <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-all duration-300 w-full ${
                        isActive 
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-500/20 ring-2 ring-indigo-500/30' 
                          : isPassed 
                            ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900/60' 
                            : 'bg-zinc-50 dark:bg-zinc-900/80 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                      }`}>
                        {isActive ? (
                          <RefreshCw className="w-3 h-3 animate-spin text-white flex-shrink-0" />
                        ) : isPassed ? (
                          <CheckCircle2 className="w-3 h-3 text-indigo-500 flex-shrink-0" />
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-600 flex-shrink-0" />
                        )}
                        <div className="flex flex-col truncate">
                          <span className="truncate leading-none">{step.label}</span>
                          <span className={`text-[9px] truncate mt-0.5 font-normal ${isActive ? 'text-indigo-100' : 'text-zinc-500 dark:text-zinc-400'}`}>{step.desc}</span>
                        </div>
                      </div>
                      {idx < PIPELINE_STEPS.length - 1 && (
                        <span className="text-zinc-300 dark:text-zinc-700 text-xs flex-shrink-0">›</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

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
                  <div className="w-full bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800/80 rounded-3xl p-5 md:p-6 shadow-xs relative group transition-all duration-300">
                    <div className="flex justify-between items-center mb-4 pb-3 border-b border-zinc-100 dark:border-zinc-800/60">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-center">
                          <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        </div>
                        <span className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">Synthesis Engine</span>
                      </div>
                      
                      <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => handleCopy(msg.content)} 
                          className="p-1.5 bg-zinc-50 dark:bg-zinc-850 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 border border-zinc-200/40 dark:border-zinc-800/40 transition-colors" 
                          title="Copy text"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleExport(msg.content, idx)} 
                          className="p-1.5 bg-zinc-50 dark:bg-zinc-850 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 border border-zinc-200/40 dark:border-zinc-800/40 transition-colors" 
                          title="Export as document"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="prose dark:prose-invert prose-indigo max-w-none text-zinc-800 dark:text-zinc-200 text-sm md:text-base leading-relaxed font-sans">
                      <ReactMarkdown
                        components={{
                          code(props) {
                            const {children, className, node: _node, ref: _ref, ...rest} = props
                            const match = /language-(\w+)/.exec(className || '')
                            const codeContent = String(children).replace(/\n$/, '');
                            return match ? (
                              <div className="my-3 rounded-xl overflow-hidden border border-zinc-200/80 dark:border-zinc-800/80 shadow-xs">
                                <div className="flex items-center justify-between px-4 py-2 bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200/60 dark:border-zinc-800/60 text-xs text-zinc-600 dark:text-zinc-300 font-mono">
                                  <span className="uppercase text-[11px] tracking-wider font-semibold">{match[1]}</span>
                                  <button
                                    onClick={() => handleCopy(codeContent)}
                                    className="flex items-center gap-1 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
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
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Compiling Solution...</span>
                </div>
                
                <div className="prose dark:prose-invert prose-indigo max-w-none text-zinc-800 dark:text-zinc-200 text-sm md:text-base leading-relaxed font-sans">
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
              <div className="flex flex-col items-center justify-center py-6 md:py-10 my-auto">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-4 animate-bounce">
                  <Sparkles className="w-7 h-7 text-white" />
                </div>
                <h2 className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 tracking-tight">Chimera Cognition OS</h2>
                <p className="text-xs md:text-sm text-zinc-600 dark:text-zinc-300 max-w-md text-center mt-1.5 mb-8 font-medium">
                  Multi-agent cognitive engine. Select a starter prompt below or type your custom objective.
                </p>

                {/* Grid of Starter Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 w-full max-w-2xl px-2">
                  {STARTER_CHIPS.map((chip, idx) => (
                    <button
                      key={idx}
                      onClick={() => handlePromptSubmit(chip.prompt)}
                      className="group text-left p-4 rounded-2xl bg-white/90 dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800/80 hover:border-indigo-500 dark:hover:border-indigo-500 shadow-xs hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 flex flex-col gap-1.5 cursor-pointer backdrop-blur-sm"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-base">{chip.icon}</span>
                        <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{chip.title}</span>
                      </div>
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-snug">{chip.desc}</p>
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
              className="absolute bottom-24 right-6 p-2.5 bg-indigo-600 text-white rounded-full shadow-lg hover:bg-indigo-700 transition-all z-20 animate-fade-in cursor-pointer"
              title="Scroll to bottom"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
          )}

          {/* Prompt Form Entry (Spacious Padded Container) */}
          <form onSubmit={handleSubmit} className="relative pb-4 pt-2">
            <div className="bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl hover:shadow-2xl focus-within:border-indigo-500 dark:focus-within:border-indigo-500 p-3.5 backdrop-blur-md transition-all duration-300">
              <div className="flex items-end gap-3">
                <textarea 
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isProcessing}
                  rows={1}
                  placeholder="Ask Chimera to architect, brainstorm, write, or audit anything..."
                  className="grow bg-transparent text-sm text-zinc-900 dark:text-zinc-100 pl-3 py-2.5 focus:outline-none placeholder:text-zinc-400 dark:placeholder:text-zinc-400 resize-none max-h-32 min-h-[44px]"
                />
                
                {/* Prominent Memory Active Toggle */}
                <button 
                  type="button"
                  onClick={() => setUseGlobalMemory(!useGlobalMemory)}
                  className={`px-3 py-2.5 rounded-xl border transition-all flex items-center gap-1.5 text-xs font-bold flex-shrink-0 cursor-pointer ${
                    useGlobalMemory 
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/20' 
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                  }`}
                  title={useGlobalMemory ? "Cross-session memory enabled" : "Temporary sandbox session"}
                  disabled={isProcessing}
                >
                  <Brain className="w-4 h-4" />
                  <span className="hidden sm:inline">{useGlobalMemory ? 'Memory ON' : 'Sandbox'}</span>
                </button>

                {/* Send Button */}
                <button 
                  type="submit" 
                  disabled={isProcessing || !input.trim()}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-zinc-100 dark:disabled:bg-zinc-800 disabled:text-zinc-400 px-4 py-2.5 rounded-xl transition-all shadow-md shadow-indigo-600/20 cursor-pointer disabled:cursor-not-allowed flex-shrink-0 flex items-center gap-1.5 text-xs font-bold"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
              
              <div className="flex items-center justify-between px-3 pt-2 pb-0.5 text-[10px] text-zinc-500 dark:text-zinc-400 font-mono">
                <span>Enter to submit • Shift + Enter for newline</span>
                <span>{useGlobalMemory ? '🧠 Cross-Session Memory Active' : '⚡ Temporary Session'}</span>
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
