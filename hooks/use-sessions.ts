"use client"

import { useState, useEffect, useCallback } from 'react'
import { useAppStore } from '@/lib/store'
import { apiClient } from '@/lib/api-client'

/**
 * Hook for loading and managing sessions from the backend.
 */
export function useSessions() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  
  const sessions = useAppStore((state) => state.sessions)
  const setSessions = useAppStore((state) => state.setSessions)
  const setActiveSession = useAppStore((state) => state.setActiveSession)
  const activeSessionId = useAppStore((state) => state.activeSessionId)
  const isAuthenticated = useAppStore((state) => state.isAuthenticated)

  /**
   * Load sessions from the backend API.
   */
  const loadSessions = useCallback(async () => {
    if (!isAuthenticated) return
    
    setIsLoading(true)
    setError(null)

    try {
      const response = await apiClient.getSessions()
      
      // Transform API response to store format
      const transformedSessions = response.map((s: any) => ({
        id: s.id,
        title: s.title || 'Untitled Session',
        status: s.status || 'active',
        type: s.type || 'service-request',
        createdAt: new Date(s.created_at),
        updatedAt: new Date(s.updated_at),
        snowTicketId: s.snow_ticket_id,
        messages: [],
      }))
      
      setSessions(transformedSessions)
      
      // Set first session as active if none selected and load its messages
      const currentActiveId = activeSessionId
      if (transformedSessions.length > 0) {
        const activeId = currentActiveId || transformedSessions[0].id
        setActiveSession(activeId)
        
        // Auto-load messages for active session
        await loadMessages(activeId)
      }
      
    } catch (err) {
      console.error('Failed to load sessions:', err)
      setError(err as Error)
    } finally {
      setIsLoading(false)
    }
  }, [isAuthenticated, setSessions, setActiveSession, activeSessionId])

  /**
   * Load messages for a specific session.
   */
  const loadMessages = useCallback(async (sessionId: string) => {
    try {
      const messages = await apiClient.getMessages(sessionId)
      
      // Transform and add messages to session
      const transformedMessages = messages.map((m: any) => ({
        id: m.id,
        role: m.role === 'assistant' ? 'agent' : m.role,
        content: m.content,
        timestamp: new Date(m.created_at),
        confidentiality: m.confidentiality_label,
        confidentialityScore: m.confidentiality_score,
      }))
      
      // Update session with messages
      const updateSession = useAppStore.getState().updateSession
      updateSession(sessionId, { messages: transformedMessages })
      
    } catch (err) {
      console.error('Failed to load messages:', err)
    }
  }, [])

  /**
   * Switch to a different session and load its messages.
   */
  const switchSession = useCallback(async (sessionId: string) => {
    setActiveSession(sessionId)
    
    // Load messages if not already loaded
    const session = sessions.find(s => s.id === sessionId)
    if (session && session.messages.length === 0) {
      await loadMessages(sessionId)
    }
  }, [sessions, setActiveSession, loadMessages])

  /**
   * Delete a session and all its data.
   */
  const deleteSession = useCallback(async (sessionId: string) => {
    try {
      await apiClient.deleteSession(sessionId)
      
      // Remove from store
      const removeSession = useAppStore.getState().removeSession
      removeSession(sessionId)
      
      // If deleted session was active, switch to another session
      if (activeSessionId === sessionId) {
        const remainingSessions = sessions.filter(s => s.id !== sessionId)
        if (remainingSessions.length > 0) {
          setActiveSession(remainingSessions[0].id)
        } else {
          setActiveSession(null)
        }
      }
      
      return true
    } catch (err) {
      console.error('Failed to delete session:', err)
      throw err
    }
  }, [sessions, activeSessionId, setActiveSession])

  // Load sessions on mount when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadSessions()
    }
  }, [isAuthenticated, loadSessions])

  return {
    sessions,
    isLoading,
    error,
    loadSessions,
    loadMessages,
    switchSession,
    deleteSession,
  }
}

export default useSessions
