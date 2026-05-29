/**
 * Global SSE Connection Manager
 * 
 * Manages EventSource connections globally so they persist across
 * component re-renders and tab switches. Only closes connections
 * when explicitly requested.
 */

interface ConnectionListener {
  onopen?: () => void
  onerror?: (event: Event) => void
  onmessage?: (event: MessageEvent) => void
  [eventType: string]: ((event: MessageEvent) => void) | (() => void) | undefined
}

class SSEConnectionManager {
  private connections: Map<string, EventSource> = new Map()
  private listeners: Map<string, Set<ConnectionListener>> = new Map()
  private messageHandlers: Map<string, Map<string, (event: MessageEvent) => void>> = new Map()

  /**
   * Create or get an existing connection
   */
  getConnection(
    url: string,
    onOpen?: () => void,
    onError?: (event: Event) => void
  ): EventSource {
    // Return existing connection if available
    if (this.connections.has(url)) {
      console.log('[SSE Manager] Returning existing connection for:', url)
      return this.connections.get(url)!
    }

    console.log('[SSE Manager] Creating new connection for:', url)

    try {
      const eventSource = new EventSource(url)

      eventSource.onopen = () => {
        console.log('[SSE Manager] Connection opened:', url)
        onOpen?.()
      }

      eventSource.onerror = (event) => {
        console.error('[SSE Manager] Connection error:', url, event)
        // Don't close on error - let handlers decide
        onError?.(event)
      }

      this.connections.set(url, eventSource)
      this.messageHandlers.set(url, new Map())

      return eventSource
    } catch (err) {
      console.error('[SSE Manager] Failed to create connection:', err)
      throw err
    }
  }

  /**
   * Add event listener to connection
   */
  addEventListener(
    url: string,
    eventType: string,
    handler: (event: MessageEvent) => void
  ): void {
    const eventSource = this.connections.get(url)
    if (!eventSource) {
      console.warn('[SSE Manager] Connection not found for:', url)
      return
    }

    const handlers = this.messageHandlers.get(url)
    if (!handlers) {
      console.warn('[SSE Manager] Handlers not found for:', url)
      return
    }

    // Store handler reference for cleanup
    handlers.set(eventType, handler)

    // Add listener to EventSource
    eventSource.addEventListener(eventType, handler)
    console.log('[SSE Manager] Added listener for event type:', eventType)
  }

  /**
   * Close a specific connection
   */
  closeConnection(url: string): void {
    const eventSource = this.connections.get(url)
    if (eventSource) {
      console.log('[SSE Manager] Closing connection:', url)
      eventSource.close()
      this.connections.delete(url)
      this.messageHandlers.delete(url)
    }
  }

  /**
   * Connect with handlers (convenience method)
   */
  connect(
    url: string,
    handlers: Record<string, (event: MessageEvent) => void>
  ): EventSource {
    const eventSource = this.getConnection(url, 
      () => console.log('[SSE Manager] Connected to:', url),
      (event) => {
        // Only log errors, don't throw - EventSource will auto-retry
        console.error('[SSE Manager] Connection error for:', url, event)
      }
    )

    // Add all event handlers
    Object.entries(handlers).forEach(([eventType, handler]) => {
      this.addEventListener(url, eventType, handler)
    })

    return eventSource
  }

  /**
   * Disconnect by runId (convenience method)
   */
  disconnect(runId: string): void {
    // Find connection by runId in URL
    for (const [url, eventSource] of this.connections.entries()) {
      if (url.includes(`/runs/${runId}`)) {
        this.closeConnection(url)
        break
      }
    }
  }

  /**
   * Check if connection is active
   */
  isConnected(url: string): boolean {
    return this.connections.has(url) && this.connections.get(url)!.readyState === EventSource.OPEN
  }

  /**
   * Close all connections
   */
  closeAll(): void {
    console.log('[SSE Manager] Closing all connections')
    this.connections.forEach((eventSource) => {
      eventSource.close()
    })
    this.connections.clear()
    this.messageHandlers.clear()
  }
}

// Export singleton instance
export const sseManager = new SSEConnectionManager()
