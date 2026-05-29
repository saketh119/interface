/**
 * SSE Hook for Real-time Streaming
 * 
 * Per HLD: SSE for agent streaming tokens, analysis events, references,
 * confidentiality updates, and VM console output.
 */

import { useState, useEffect, useCallback, useRef } from 'react';

// Event types per HLD
export type SSEEventType = 
  | 'token'           // Streaming tokens
  | 'node'            // Agent node transitions
  | 'analysis'        // Analysis events
  | 'reference'       // External references
  | 'confidentiality' // Confidentiality updates
  | 'status'          // Run status changes
  | 'error'           // Error events
  | 'complete'        // Run completion
  | 'approval'        // Approval requests
  | 'vm_output'       // VM stdout/stderr
  | 'vm_prompt'       // VM password/approval prompts
  | 'heartbeat';      // Keep-alive

export interface SSEEvent {
  event: SSEEventType;
  data: Record<string, unknown>;
  timestamp: string;
  id?: string;
}

export interface UseSSEOptions {
  url: string;
  onEvent?: (event: SSEEvent) => void;
  onError?: (error: Error) => void;
  onOpen?: () => void;
  onClose?: () => void;
  autoReconnect?: boolean;
  maxRetries?: number;
  retryDelay?: number;
}

export interface UseSSEReturn {
  isConnected: boolean;
  isReconnecting: boolean;
  lastEvent: SSEEvent | null;
  error: Error | null;
  connect: () => void;
  disconnect: () => void;
  reconnect: () => void;
}

export function useSSE(options: UseSSEOptions): UseSSEReturn {
  const {
    url,
    onEvent,
    onError,
    onOpen,
    onClose,
    autoReconnect = true,
    maxRetries = 5,
    retryDelay = 3000,
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [lastEvent, setLastEvent] = useState<SSEEvent | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const retryCountRef = useRef(0);
  const lastEventIdRef = useRef<string | null>(null);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsConnected(false);
    setIsReconnecting(false);
    onClose?.();
  }, [onClose]);

  const connect = useCallback(() => {
    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    // Build URL with last event ID for reconnection
    let connectUrl = url;
    if (lastEventIdRef.current) {
      const separator = url.includes('?') ? '&' : '?';
      connectUrl = `${url}${separator}lastEventId=${lastEventIdRef.current}`;
    }

    const eventSource = new EventSource(connectUrl);
    eventSourceRef.current = eventSource;

    eventSource.onopen = () => {
      setIsConnected(true);
      setIsReconnecting(false);
      setError(null);
      retryCountRef.current = 0;
      onOpen?.();
    };

    eventSource.onerror = (e) => {
      const err = new Error('SSE connection error');
      setError(err);
      setIsConnected(false);
      onError?.(err);

      // Auto-reconnect logic
      if (autoReconnect && retryCountRef.current < maxRetries) {
        setIsReconnecting(true);
        retryCountRef.current += 1;
        
        setTimeout(() => {
          connect();
        }, retryDelay * Math.pow(2, retryCountRef.current - 1)); // Exponential backoff
      } else {
        disconnect();
      }
    };

    // Handle all event types
    const eventTypes: SSEEventType[] = [
      'token', 'node', 'analysis', 'reference', 'confidentiality',
      'status', 'error', 'complete', 'approval', 'vm_output',
      'vm_prompt', 'heartbeat'
    ];

    eventTypes.forEach((eventType) => {
      eventSource.addEventListener(eventType, (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data);
          const event: SSEEvent = {
            event: eventType,
            data,
            timestamp: new Date().toISOString(),
            id: e.lastEventId,
          };

          // Store last event ID for reconnection
          if (e.lastEventId) {
            lastEventIdRef.current = e.lastEventId;
          }

          setLastEvent(event);
          onEvent?.(event);

          // Handle completion
          if (eventType === 'complete' || eventType === 'error') {
            disconnect();
          }
        } catch (parseError) {
          console.error('Failed to parse SSE event:', parseError);
        }
      });
    });

    // Default message handler
    eventSource.onmessage = (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data);
        const event: SSEEvent = {
          event: data.event || 'message',
          data: data.data || data,
          timestamp: data.timestamp || new Date().toISOString(),
          id: e.lastEventId,
        };

        if (e.lastEventId) {
          lastEventIdRef.current = e.lastEventId;
        }

        setLastEvent(event);
        onEvent?.(event);
      } catch (parseError) {
        console.error('Failed to parse SSE message:', parseError);
      }
    };
  }, [url, onEvent, onError, onOpen, autoReconnect, maxRetries, retryDelay, disconnect]);

  const reconnect = useCallback(() => {
    retryCountRef.current = 0;
    connect();
  }, [connect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    isReconnecting,
    lastEvent,
    error,
    connect,
    disconnect,
    reconnect,
  };
}

/**
 * Hook for chat streaming with token buffering
 */
export interface UseChatStreamOptions {
  runId: string;
  baseUrl?: string;
  onToken?: (token: string) => void;
  onAnalysis?: (analysis: Record<string, unknown>) => void;
  onReference?: (reference: Record<string, unknown>) => void;
  onConfidentiality?: (score: number, label: string) => void;
  onNode?: (node: string, message: string) => void;
  onComplete?: () => void;
  onError?: (error: Error) => void;
}

export function useChatStream(options: UseChatStreamOptions) {
  const {
    runId,
    baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
    onToken,
    onAnalysis,
    onReference,
    onConfidentiality,
    onNode,
    onComplete,
    onError,
  } = options;

  const [tokens, setTokens] = useState<string[]>([]);
  const [content, setContent] = useState('');
  const [analysis, setAnalysis] = useState<Record<string, unknown>[]>([]);
  const [references, setReferences] = useState<Record<string, unknown>[]>([]);
  const [confidentiality, setConfidentiality] = useState<{ score: number; label: string } | null>(null);
  const [currentNode, setCurrentNode] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  // Token buffer for smooth rendering (50-150ms batching per HLD)
  const tokenBufferRef = useRef<string[]>([]);
  const flushIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const flushTokenBuffer = useCallback(() => {
    if (tokenBufferRef.current.length > 0) {
      const bufferedTokens = tokenBufferRef.current.join('');
      tokenBufferRef.current = [];
      
      setTokens((prev) => [...prev, bufferedTokens]);
      setContent((prev) => prev + bufferedTokens);
      onToken?.(bufferedTokens);
    }
  }, [onToken]);

  const handleEvent = useCallback((event: SSEEvent) => {
    switch (event.event) {
      case 'token':
        const tokenContent = event.data.content as string;
        if (tokenContent) {
          tokenBufferRef.current.push(tokenContent);
        }
        break;

      case 'analysis':
        setAnalysis((prev) => [...prev, event.data]);
        onAnalysis?.(event.data);
        break;

      case 'reference':
        setReferences((prev) => [...prev, event.data]);
        onReference?.(event.data);
        break;

      case 'confidentiality':
        const score = event.data.score as number;
        const label = event.data.label as string;
        setConfidentiality({ score, label });
        onConfidentiality?.(score, label);
        break;

      case 'node':
        const node = event.data.node as string;
        setCurrentNode(node);
        onNode?.(node, event.data.message as string);
        break;

      case 'complete':
        flushTokenBuffer();
        setIsStreaming(false);
        onComplete?.();
        break;

      case 'error':
        flushTokenBuffer();
        setIsStreaming(false);
        onError?.(new Error(event.data.error as string));
        break;
    }
  }, [flushTokenBuffer, onAnalysis, onReference, onConfidentiality, onNode, onComplete, onError]);

  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  const url = `${baseUrl}/api/v1/sse/runs/${runId}${token ? `?token=${token}` : ''}`;

  const sse = useSSE({
    url,
    onEvent: handleEvent,
    onOpen: () => {
      setIsStreaming(true);
      // Start token buffer flush interval (100ms for smooth rendering)
      flushIntervalRef.current = setInterval(flushTokenBuffer, 100);
    },
    onClose: () => {
      setIsStreaming(false);
      if (flushIntervalRef.current) {
        clearInterval(flushIntervalRef.current);
        flushIntervalRef.current = null;
      }
      flushTokenBuffer();
    },
    onError: (error) => {
      setIsStreaming(false);
      onError?.(error);
    },
  });

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (flushIntervalRef.current) {
        clearInterval(flushIntervalRef.current);
      }
    };
  }, []);

  const reset = useCallback(() => {
    setTokens([]);
    setContent('');
    setAnalysis([]);
    setReferences([]);
    setConfidentiality(null);
    setCurrentNode(null);
    tokenBufferRef.current = [];
  }, []);

  return {
    ...sse,
    tokens,
    content,
    analysis,
    references,
    confidentiality,
    currentNode,
    isStreaming,
    reset,
  };
}

export default useSSE;
