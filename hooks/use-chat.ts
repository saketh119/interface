"use client"

import { useState, useCallback, useRef, useEffect } from 'react'
import { useAppStore } from '@/lib/store'
import { apiClient } from '@/lib/api-client'
import { sseManager } from '@/lib/sse-manager'

// Type declarations for Next.js environment
declare const process: {
  env: {
    NEXT_PUBLIC_API_URL?: string
  }
}

/**
 * Hook for managing chat interactions with the backend.
 * Uses SSE for real-time streaming (compulsory, no fallback).
 */
export function useChat() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const [isConnected, setIsConnected] = useState(false)

  const addMessage = useAppStore((state: any) => state.addMessage)
  const updateMessage = useAppStore((state: any) => state.updateMessage)
  const addSession = useAppStore((state: any) => state.addSession)
  const updateSession = useAppStore((state: any) => state.updateSession)
  const addCommand = useAppStore((state: any) => state.addCommand)
  const updateCommand = useAppStore((state: any) => state.updateCommand)

  const eventSourceRef = useRef<EventSource | null>(null)
  const currentMessageIdRef = useRef<string | null>(null)
  const contentRef = useRef<string>('')
  const retryCountRef = useRef<number>(0)
  const maxRetries = 3
  
  // Track active VM executions
  const activeExecutionsRef = useRef<Map<string, EventSource>>(new Map())

  // Cleanup VM executions on unmount (but NOT main SSE connection)
  useEffect(() => {
    return () => {
      // Only close VM execution streams on unmount
      activeExecutionsRef.current.forEach((es: EventSource) => es.close())
      activeExecutionsRef.current.clear()
      // NOTE: Main SSE connection persists via sseManager
    }
  }, [])

  /**
   * Connect to VM execution SSE stream
   */
  const connectVMStream = useCallback((executionId: string, command: string) => {
    const url = apiClient.getVMSSEUrl(executionId)

    console.log('[VM SSE] Connecting to:', url)

    // Add command to store immediately
    const commandId = executionId
    addCommand({
      id: commandId,
      command,
      output: '',
      timestamp: new Date(),
      isRunning: true,
    })

    try {
      const vmEventSource = new EventSource(url)
      activeExecutionsRef.current.set(executionId, vmEventSource)

      vmEventSource.onopen = () => {
        console.log('[VM SSE] Connected for execution:', executionId)
      }

      vmEventSource.onerror = (e) => {
        console.log('[VM SSE] Connection error (normal for completion)')
        vmEventSource.close()
        activeExecutionsRef.current.delete(executionId)
      }

      // Handle VM output events (command event)
      vmEventSource.addEventListener('command', (e) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[VM SSE] Command received:', data.command?.substring(0, 50))
          
          // Update command to show it's running
          updateCommand(commandId, {
            command: data.command || command,
            isRunning: data.isRunning !== false,
          })
        } catch (err) {
          console.error('[VM SSE] Error parsing command:', err)
        }
      })

      // Handle VM output events (output event)
      vmEventSource.addEventListener('output', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[VM SSE] Output received:', data.output?.substring(0, 50))
          
          // Get current output and append
          const currentCmd = useAppStore.getState().vmState.commands.find((c: any) => c.id === commandId)
          const currentOutput = currentCmd?.output || ''
          
          updateCommand(commandId, {
            output: currentOutput + (data.output || ''),
            isRunning: false,
            exitCode: data.exitCode,
          })
        } catch (err) {
          console.error('[VM SSE] Error parsing output:', err)
        }
      })

      // Handle old vm_output events (legacy)
      vmEventSource.addEventListener('vm_output', (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[VM SSE] Output received (legacy):', data.output?.substring(0, 50))
          
          // Get current output and append
          const currentCmd = useAppStore.getState().vmState.commands.find((c: any) => c.id === commandId)
          const currentOutput = currentCmd?.output || ''
          
          updateCommand(commandId, {
            output: currentOutput + (data.output || ''),
          })
        } catch (err) {
          console.error('[VM SSE] Error parsing vm_output:', err)
        }
      })

      // Handle completion
      vmEventSource.addEventListener('complete', (e) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[VM SSE] Execution complete:', executionId)
          
          updateCommand(commandId, {
            isRunning: false,
            exitCode: data.exit_code || 0,
          })
        } catch (err) {
          console.error('[VM SSE] Error parsing complete:', err)
        }
        
        vmEventSource.close()
        activeExecutionsRef.current.delete(executionId)
      })

      // Handle custom error events from backend (with data)
      vmEventSource.addEventListener('error', (e) => {
        // Only handle MessageEvent errors with data (backend errors)
        if (e instanceof MessageEvent && e.data) {
          try {
            const data = JSON.parse(e.data)
            if (data && data.error) {
              console.error('[VM SSE] Backend error event:', data)
              updateCommand(commandId, {
                isRunning: false,
                exitCode: 1,
                output: `Error: ${data.error}`,
              })
            }
          } catch (err) {
            console.log('[VM SSE] Received invalid error event data, ignoring')
          }
        }
        // Note: Connection errors are handled by vmEventSource.onerror
        
        vmEventSource.close()
        activeExecutionsRef.current.delete(executionId)
      })

    } catch (err) {
      console.error('[VM SSE] Failed to create EventSource:', err)
    }
  }, [addCommand, updateCommand])

  /**
   * Connect to SSE stream for a run using global SSE manager
   */
  const connectSSE = useCallback((runId: string, sessionId: string, agentMessageId: string) => {
    const url = apiClient.getSSEUrl(runId)

    console.log('[SSE] Connecting via global manager for run:', runId)
    
    // Don't connect to VM console immediately - wait for agent_type event
    // VM console is only for workflows that execute commands (devops, cloudops, incident, etc.)
    
    currentMessageIdRef.current = agentMessageId
    contentRef.current = ''

    // Define event handlers
    const handlers = {
      connected: (e: MessageEvent) => {
        console.log('[SSE] Connected event received')
        setIsConnected(true)
      },

      token: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          contentRef.current += data.content || ''
          console.log('[SSE] Token received:', data.content)
          updateMessage(sessionId, agentMessageId, {
            content: contentRef.current,
          })
        } catch (err) {
          console.error('[SSE] Error parsing token event:', err)
        }
      },

      node: (e: MessageEvent) => {
        console.log('[SSE] Node event:', e.data)
      },

      thinking: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] Thinking event:', data)
          
          const currentMsg = useAppStore.getState().sessions.find((s: any) => s.id === sessionId)?.messages.find((m: any) => m.id === agentMessageId)
          const currentThinking = currentMsg?.thinking || ''
          const thinkingText = data.message || data.result || ''
          
          if (thinkingText) {
            updateMessage(sessionId, agentMessageId, {
              thinking: currentThinking + (currentThinking ? '\n' : '') + thinkingText,
            })
          }
        } catch (err) {
          console.error('[SSE] Error parsing thinking event:', err)
        }
      },

      approval_required: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] Approval required event:', data)
          
          updateMessage(sessionId, agentMessageId, {
            approval: {
              id: data.approval_id,
              step: data.step,
              action: data.action,
              name: data.name,
              prompt: data.prompt,
              timeoutSeconds: data.timeout_seconds,
              context: data.context,
              status: 'pending',
            },
          })
        } catch (err) {
          console.error('[SSE] Error parsing approval_required event:', err)
        }
      },

      approval_granted: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] Approval granted event:', data)
          
          updateMessage(sessionId, agentMessageId, {
            approval: {
              id: data.approval_id,
              step: data.step,
              action: data.action,
              name: data.name,
              prompt: data.prompt,
              timeoutSeconds: data.timeout_seconds,
              context: data.context,
              status: 'approved',
            },
          })
        } catch (err) {
          console.error('[SSE] Error parsing approval_granted event:', err)
        }
      },

      approval_rejected: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] Approval rejected event:', data)
          
          updateMessage(sessionId, agentMessageId, {
            approval: {
              id: data.approval_id,
              step: data.step,
              action: data.action,
              name: data.name,
              prompt: data.prompt,
              timeoutSeconds: data.timeout_seconds,
              context: data.context,
              status: 'rejected',
            },
          })
        } catch (err) {
          console.error('[SSE] Error parsing approval_rejected event:', err)
        }
      },

      form_request: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] Form request event received!')
          console.log('[SSE] Form data:', JSON.stringify(data, null, 2))
          console.log('[SSE] Session ID:', sessionId)
          console.log('[SSE] Agent Message ID:', agentMessageId)
          console.log('[SSE] Run ID:', runId)
          
          const formData = {
            form_id: data.form_id,
            run_id: runId,
            title: data.title,
            description: data.description,
            fields: data.fields,
            status: 'pending' as const,
          }
          
          console.log('[SSE] Updating message with form:', formData)
          
          updateMessage(sessionId, agentMessageId, {
            form: formData,
          })
          
          console.log('[SSE] Message updated with form data')
        } catch (err) {
          console.error('[SSE] Error parsing form_request event:', err)
          console.error('[SSE] Event data:', e.data)
        }
      },

      complete: (e: MessageEvent) => {
        console.log('[SSE] Complete event received')
        updateMessage(sessionId, agentMessageId, {
          isStreaming: false,
          approval: null, // Clear approval state when workflow completes
        })
        setIsLoading(false)
        setIsStreaming(false)
        setIsConnected(false)
        // Disconnect from SSE manager
        sseManager.disconnect(runId)
      },

      error: (e: MessageEvent) => {
        if (e instanceof MessageEvent && e.data) {
          try {
            const data = JSON.parse(e.data)
            if (data && typeof data.error === 'string' && data.error.trim() !== '') {
              console.error('[SSE] Backend error event:', data)
              updateMessage(sessionId, agentMessageId, {
                content: `Error: ${data.error}`,
                isStreaming: false,
              })
            }
          } catch (err) {
            console.log('[SSE] Received invalid error event data, ignoring')
          }
        }
      },

      heartbeat: (e: MessageEvent) => {
        console.log('[SSE] Heartbeat received')
      },

      progress: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] Progress event:', data)
          
          // Update message with progress data
          updateMessage(sessionId, agentMessageId, {
            progress: {
              current_step: data.current_step,
              total_steps: data.total_steps,
              percentage: data.percentage,
              message: data.message,
              status: data.status,
            },
          })
        } catch (err) {
          console.error('[SSE] Error parsing progress event:', err)
        }
      },

      agent_type: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] Agent type event:', data)
          
          // Update message with agent type for dynamic display
          updateMessage(sessionId, agentMessageId, {
            agentType: data.agent_type,
          })
          
          // Connect to VM console for agents that execute commands
          const vmAgents = ['cloudops', 'devops', 'incident', 'sre', 'vmware']
          if (vmAgents.includes(data.agent_type?.toLowerCase())) {
            console.log('[SSE] Connecting to VM console for agent type:', data.agent_type)
            connectVMStream(runId, `${data.agent_type} workflow started...`)
          }
        } catch (err) {
          console.error('[SSE] Error parsing agent_type event:', err)
        }
      },

      rag_sources: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] RAG sources event:', data)
          
          // Update message with RAG sources
          updateMessage(sessionId, agentMessageId, {
            ragSources: data.sources || [],
          })
        } catch (err) {
          console.error('[SSE] Error parsing rag_sources event:', err)
        }
      },

      vm_console_output: (e: MessageEvent) => {
        try {
          const data = JSON.parse(e.data)
          console.log('[SSE] VM console output event:', data.output?.substring(0, 50))
          
          // Find or create command in VM console
          const commandId = runId // Use runId as command ID
          const currentCmd = useAppStore.getState().vmState.commands.find((c: any) => c.id === commandId)
          
          if (currentCmd) {
            // Append output to existing command
            updateCommand(commandId, {
              output: (currentCmd.output || '') + (data.output || ''),
              exitCode: data.exit_code !== undefined ? data.exit_code : currentCmd.exitCode,
              isRunning: data.exit_code === undefined, // Still running if no exit code
            })
          } else {
            // Create new command entry
            addCommand({
              id: commandId,
              command: 'Remediation execution',
              output: data.output || '',
              timestamp: new Date(),
              exitCode: data.exit_code,
              isRunning: data.exit_code === undefined,
            })
          }
        } catch (err) {
          console.error('[SSE] Error parsing vm_console_output event:', err)
        }
      },
    }

    // Connect via global SSE manager
    try {
      const eventSource = sseManager.connect(url, handlers)
      eventSourceRef.current = eventSource
      setIsConnected(true)
    } catch (err) {
      console.error('[SSE] Failed to connect via SSE manager:', err)
      updateMessage(sessionId, agentMessageId, {
        content: 'Failed to connect to streaming service. Please try again.',
        isStreaming: false,
      })
      setIsLoading(false)
      setIsStreaming(false)
    }
  }, [updateMessage, connectVMStream])

  /**
   * Send a message to the backend and stream the response.
   */
  const sendMessage = useCallback(async (sessionId: string, content: string) => {
    setIsLoading(true)
    setIsStreaming(true)
    setError(null)

    // Add user message to store immediately
    const userMessageId = `msg-${Date.now()}`
    addMessage(sessionId, {
      id: userMessageId,
      role: 'user',
      content,
      timestamp: new Date(),
    })

    // Add placeholder for agent response
    const agentMessageId = `msg-${Date.now() + 1}`
    addMessage(sessionId, {
      id: agentMessageId,
      role: 'agent',
      content: '',
      timestamp: new Date(),
      isStreaming: true,
    })

    try {
      // Send message to backend
      const response = await apiClient.sendMessage(sessionId, content)
      const { run_id } = response

      // Try SSE first, with polling fallback
      connectSSE(run_id, sessionId, agentMessageId)

    } catch (err) {
      setError(err as Error)
      setIsLoading(false)
      setIsStreaming(false)
      
      // Update error message
      updateMessage(sessionId, agentMessageId, {
        content: `Error: ${(err as Error).message}. Please try again.`,
        isStreaming: false,
      })
    }
  }, [addMessage, updateMessage, connectSSE])

  /**
   * Create a new session.
   */
  const createSession = useCallback(async (title?: string, type?: string) => {
    setIsLoading(true)
    setError(null)

    try {
      const session = await apiClient.createSession(title)
      
      addSession({
        id: session.id,
        title: session.title || title || 'New Session',
        status: 'active',
        type: (type as 'service-request' | 'change-request' | 'incident' | 'problem') || 'service-request',
        createdAt: new Date(session.created_at),
        updatedAt: new Date(session.updated_at),
        messages: [],
      })

      setIsLoading(false)
      return session
    } catch (err) {
      setError(err as Error)
      setIsLoading(false)
      throw err
    }
  }, [addSession])

  /**
   * Close a session.
   */
  const closeSession = useCallback(async (sessionId: string) => {
    setIsLoading(true)
    setError(null)

    try {
      await apiClient.closeSession(sessionId)
      updateSession(sessionId, { status: 'closed' })
      setIsLoading(false)
    } catch (err) {
      setError(err as Error)
      setIsLoading(false)
      throw err
    }
  }, [updateSession])

  /**
   * Delete a session.
   */
  const deleteSession = useCallback(async (sessionId: string) => {
    setIsLoading(true)
    setError(null)

    try {
      await apiClient.closeSession(sessionId)
      
      // Remove from store
      const sessions = useAppStore.getState().sessions
      const filteredSessions = sessions.filter((s: any) => s.id !== sessionId)
      useAppStore.getState().setSessions(filteredSessions)
      
      // If deleted session was active, switch to another session
      const activeSessionId = useAppStore.getState().activeSessionId
      if (activeSessionId === sessionId && filteredSessions.length > 0) {
        useAppStore.getState().setActiveSession(filteredSessions[0].id)
      } else if (filteredSessions.length === 0) {
        useAppStore.getState().setActiveSession(null)
      }
      
      setIsLoading(false)
    } catch (err) {
      setError(err as Error)
      setIsLoading(false)
      throw err
    }
  }, [])

  /**
   * Submit feedback for a message.
   */
  const submitFeedback = useCallback(async (
    messageId: string,
    feedbackType: 'up' | 'down',
    comment?: string,
    sensitivityFlag?: boolean
  ) => {
    try {
      await apiClient.submitFeedback({
        message_id: messageId,
        feedback_type: feedbackType,
        comment,
        sensitivity_flag: sensitivityFlag,
      })
    } catch (err) {
      console.error('Failed to submit feedback:', err)
    }
  }, [])

  /**
   * Cancel the current run.
   */
  const cancelRun = useCallback(async () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close()
      eventSourceRef.current = null
    }
    setIsLoading(false)
    setIsStreaming(false)
    setIsConnected(false)
  }, [])

  /**
   * Submit form response for missing parameters.
   */
  const submitForm = useCallback(async (
    sessionId: string,
    formId: string,
    runId: string,
    values: Record<string, any>
  ) => {
    setIsLoading(true)
    setError(null)

    try {
      await apiClient.submitFormResponse(sessionId, formId, runId, values)
      
      // Update the message to show form was submitted
      const messages = useAppStore.getState().sessions.find((s: any) => s.id === sessionId)?.messages || []
      const formMessage = messages.find((m: any) => m.form?.form_id === formId)
      
      if (formMessage) {
        updateMessage(sessionId, formMessage.id, {
          form: {
            ...formMessage.form,
            status: 'submitted'
          }
        })
      }
      
      setIsLoading(false)
    } catch (err) {
      setError(err as Error)
      setIsLoading(false)
      throw err
    }
  }, [updateMessage])

  return {
    isLoading,
    error,
    isStreaming,
    isConnected,
    sendMessage,
    createSession,
    closeSession,
    deleteSession,
    submitFeedback,
    cancelRun,
    submitForm,
  }
}

export default useChat
