"use client"

import { useState, useCallback, useRef, useEffect } from 'react'
import { useAppStore } from '@/lib/store'
import { apiClient } from '@/lib/api-client'
import { useSSE, SSEEvent } from './use-sse'

/**
 * Hook for managing VM console interactions.
 * Handles command execution, SSE streaming, and approval/password prompts.
 */
export function useVMConsole() {
  const [isExecuting, setIsExecuting] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const [currentExecutionId, setCurrentExecutionId] = useState<string | null>(null)

  const addCommand = useAppStore((state) => state.addCommand)
  const updateCommand = useAppStore((state) => state.updateCommand)
  const setPrompt = useAppStore((state) => state.setPrompt)
  const setConnected = useAppStore((state) => state.setConnected)
  const setReconnecting = useAppStore((state) => state.setReconnecting)

  const outputBufferRef = useRef<string>('')

  // Handle SSE events for VM output
  const handleVMEvent = useCallback((event: SSEEvent) => {
    switch (event.event) {
      case 'vm_output':
        const output = event.data.output as string
        const stream = event.data.stream as 'stdout' | 'stderr'
        
        outputBufferRef.current += output
        
        if (currentExecutionId) {
          updateCommand(currentExecutionId, {
            output: outputBufferRef.current,
          })
        }
        break

      case 'vm_prompt':
        const promptType = event.data.type as 'password' | 'approval' | 'input'
        const message = event.data.message as string
        const commandId = event.data.command_id as string
        
        setPrompt({
          type: promptType,
          message,
          commandId,
        })
        break

      case 'complete':
        const exitCode = event.data.exit_code as number
        
        if (currentExecutionId) {
          updateCommand(currentExecutionId, {
            exitCode,
            isRunning: false,
          })
        }
        
        setIsExecuting(false)
        setCurrentExecutionId(null)
        outputBufferRef.current = ''
        break

      case 'error':
        setError(new Error(event.data.error as string))
        setIsExecuting(false)
        
        if (currentExecutionId) {
          updateCommand(currentExecutionId, {
            isRunning: false,
            exitCode: 1,
            output: outputBufferRef.current + `\nError: ${event.data.error}`,
          })
        }
        break
    }
  }, [currentExecutionId, updateCommand, setPrompt])

  // SSE connection for VM output
  const vmSSE = useSSE({
    url: currentExecutionId 
      ? apiClient.getVMSSEUrl(currentExecutionId)
      : '',
    onEvent: handleVMEvent,
    onOpen: () => setConnected(true),
    onClose: () => setConnected(false),
    onError: (err) => {
      setError(err)
      setConnected(false)
    },
    autoReconnect: true,
  })

  // Connect SSE when execution starts
  useEffect(() => {
    if (currentExecutionId && !vmSSE.isConnected) {
      vmSSE.connect()
    }
  }, [currentExecutionId, vmSSE])

  /**
   * Execute a command in the VM.
   */
  const executeCommand = useCallback(async (
    command: string,
    workingDirectory?: string,
    timeout?: number
  ) => {
    setIsExecuting(true)
    setError(null)
    outputBufferRef.current = ''

    // Add command to store immediately
    const commandId = `cmd-${Date.now()}`
    addCommand({
      id: commandId,
      command,
      output: '',
      timestamp: new Date(),
      isRunning: true,
    })

    try {
      const response = await apiClient.executeVMCommand({
        command,
        working_directory: workingDirectory,
        timeout,
      })

      setCurrentExecutionId(response.execution_id)
      
      // Update command with execution ID
      updateCommand(commandId, {
        id: response.execution_id,
      })

    } catch (err) {
      setError(err as Error)
      setIsExecuting(false)
      
      updateCommand(commandId, {
        isRunning: false,
        exitCode: 1,
        output: `Error: ${(err as Error).message}`,
      })
    }
  }, [addCommand, updateCommand])

  /**
   * Send input to the VM (for password prompts, etc.).
   */
  const sendInput = useCallback(async (input: string) => {
    if (!currentExecutionId) return

    try {
      await apiClient.sendVMInput(currentExecutionId, input)
      setPrompt(undefined)
    } catch (err) {
      setError(err as Error)
    }
  }, [currentExecutionId, setPrompt])

  /**
   * Respond to an approval prompt.
   */
  const respondToApproval = useCallback(async (
    approvalId: string,
    approved: boolean,
    comment?: string
  ) => {
    try {
      await apiClient.respondToApproval({
        approval_id: approvalId,
        approved,
        comment,
      })
      setPrompt(undefined)
    } catch (err) {
      setError(err as Error)
    }
  }, [setPrompt])

  /**
   * Disconnect from VM console.
   */
  const disconnect = useCallback(() => {
    vmSSE.disconnect()
    setCurrentExecutionId(null)
    setIsExecuting(false)
  }, [vmSSE])

  /**
   * Reconnect to VM console.
   */
  const reconnect = useCallback(() => {
    if (currentExecutionId) {
      vmSSE.reconnect()
    }
  }, [currentExecutionId, vmSSE])

  return {
    isExecuting,
    isConnected: vmSSE.isConnected,
    isReconnecting: vmSSE.isReconnecting,
    error,
    executeCommand,
    sendInput,
    respondToApproval,
    disconnect,
    reconnect,
  }
}

export default useVMConsole
