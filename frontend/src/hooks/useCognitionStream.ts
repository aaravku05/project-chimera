import { useState, useRef, useCallback } from 'react';

export type CognitionPhase = 
  | 'IDLE' 
  | 'DIVERGENT_EXPLORATION' 
  | 'ENGINEERING_STRUCTURING' 
  | 'CONTRARIAN_DEBATE' 
  | 'EXECUTIVE_SYNTHESIS' 
  | 'COMPLETED' 
  | 'ERROR';

export function useCognitionStream() {
  const [phase, setPhase] = useState<CognitionPhase>('IDLE');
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

  const streamPrompt = async (prompt: string) => {
    setIsProcessing(true);
    setPhase('DIVERGENT_EXPLORATION');
    setMarkdown('');
    rawMarkdownRef.current = '';
    pendingBufferRef.current = '';
    try {
      const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const token = localStorage.getItem('token');
      const response = await fetch(`${backendUrl}/api/cognition/stream`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ prompt }),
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
                
                if (parsed.type === 'meta' && parsed.phase) {
                  setPhase(parsed.phase as CognitionPhase);
                  // Immediately flush any text when phase changes
                  flushBuffer();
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
      
      // Final flush
      flushBuffer();
      setPhase('COMPLETED');
    } catch (error) {
      console.error("Cognition Stream Error:", error);
      setPhase('ERROR');
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    phase,
    markdown,
    isProcessing,
    streamPrompt
  };
}
