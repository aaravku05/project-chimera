import { useState, useRef, useCallback, useEffect } from 'react';
import { useWorkspaces } from '../contexts/WorkspaceContext';

export type CognitionPhase = string;

export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function useCognitionStream() {
  const { activeWorkspaceId, activeSessionId, createSession, setActiveSessionId } = useWorkspaces();
  const [messages, setMessages] = useState<Message[]>([]);
  const [phase, setPhase] = useState<CognitionPhase>('IDLE');
  const [resolvedMode, setResolvedMode] = useState<'technical' | 'creative' | null>(null);
  const [markdown, setMarkdown] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  
  // Ref to hold the raw accumulated markdown to avoid state-stale closures
  const rawMarkdownRef = useRef('');
  // Ref for throttling flush
  const pendingBufferRef = useRef('');
  const flushTimeoutRef = useRef<number | null>(null);

  const flushBuffer = useCallback(() => {
    if (pendingBufferRef.current) {
      rawMarkdownRef.current += pendingBufferRef.current;
      setMarkdown(rawMarkdownRef.current);
      pendingBufferRef.current = '';
    }
    flushTimeoutRef.current = null;
  }, []);

  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      return;
    }
    const fetchMessages = async () => {
      try {
        const token = localStorage.getItem('token');
        const backendUrl = import.meta.env.VITE_API_URL || '';
        const res = await fetch(`${backendUrl}/api/sessions/${activeSessionId}/messages`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setMessages(data);
        }
      } catch (e) {
        console.error("Failed to load session messages", e);
      }
    };
    fetchMessages();
  }, [activeSessionId]);

  const streamPrompt = async (prompt: string, useGlobalMemory: boolean = true, mode: string = 'auto') => {
    setIsProcessing(true);
    setPhase('INITIALIZING');
    setResolvedMode(mode !== 'auto' ? (mode as 'technical' | 'creative') : null);
    setMarkdown('');
    rawMarkdownRef.current = '';
    pendingBufferRef.current = '';
    
    let targetSessionId = activeSessionId;
    if (!targetSessionId) {
      const newSession = await createSession();
      if (!newSession) {
        setPhase('ERROR');
        setIsProcessing(false);
        return;
      }
      targetSessionId = newSession.id;
    }

    try {
      // Add user message immediately for optimistic UI
      setMessages(prev => [...prev, { role: 'user', content: prompt }]);
      
      const backendUrl = import.meta.env.VITE_API_URL || '';
      const token = localStorage.getItem('token');
      const response = await fetch(`${backendUrl}/api/cognition/stream`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          prompt, 
          session_id: targetSessionId,
          workspace_id: activeWorkspaceId,
          use_global_memory: useGlobalMemory,
          mode
        }),
      });

      if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please wait a moment before trying again.');
      }
      if (response.status === 403 || response.status === 401) {
        throw new Error('Authentication error. Please log in again.');
      }
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      if (!response.body) {
        throw new Error('No readable stream from response.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      
      let done = false;
      let buffer = '';

      while (!done) {
        const { value, done: streamDone } = await reader.read();
        done = streamDone;
        
        if (value) {
          buffer += decoder.decode(value, { stream: true });
          
          // SSE data format is: data: {json}\n\n
          const lines = buffer.split('\n\n');
          // Keep the last partial chunk in the buffer
          buffer = lines.pop() || '';
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const dataStr = line.substring(6).trim();
              if (!dataStr) continue;
              
              try {
                const parsed = JSON.parse(dataStr);
                
                if (parsed.type === 'meta') {
                  if (parsed.phase) setPhase(parsed.phase as CognitionPhase);
                  if (parsed.mode_resolved) setResolvedMode(parsed.mode_resolved as 'technical' | 'creative');
                  // Immediately flush any text when phase changes
                  flushBuffer();
                } else if (parsed.type === 'error' && parsed.text) {
                  // BUG-8 FIX: Handle error events from backend distinctly
                  flushBuffer();
                  pendingBufferRef.current += parsed.text;
                  flushBuffer();
                  setPhase('ERROR');
                } else if (parsed.type === 'chunk' && parsed.text) {
                  pendingBufferRef.current += parsed.text;
                  
                  // Throttle the React state updates to ~30ms
                  if (!flushTimeoutRef.current) {
                    flushTimeoutRef.current = window.setTimeout(flushBuffer, 30);
                  }
                }
              } catch (e) {
                console.error("Failed to parse SSE line:", line, e);
              }
            }
          }
        }
      }
      
      // Ensure the very last chunk is flushed
      flushBuffer();
      setPhase('COMPLETED');
      setIsProcessing(false);
      
      // Push the final markdown into the messages array and clear the streaming markdown
      const finalContent = rawMarkdownRef.current;
      setMessages(prev => [...prev, { role: 'assistant', content: finalContent }]);
      setMarkdown('');
      rawMarkdownRef.current = '';

    } catch (error) {
      console.error("Cognition Stream Error:", error);
      setPhase('ERROR');
    } finally {
      setIsProcessing(false);
    }
  };

  const clearMessages = () => {
    setActiveSessionId(null);
    setMessages([]);
    setMarkdown('');
    rawMarkdownRef.current = '';
    setPhase('IDLE');
    setResolvedMode(null);
  };

  return { messages, phase, resolvedMode, markdown, isProcessing, streamPrompt, clearMessages };
}
