"use client"

import { useRef, useEffect } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ChatMessage } from "./chat-message"
import { AnalysisPanel } from "./analysis-panel"
import { MessageComposer } from "./message-composer"
import { ConnectionStatus } from "./connection-status"
import { SessionClosedBanner } from "./session-closed-banner"
import { useActiveSession, useAppStore } from "@/lib/store"
import { MessageCircleIcon, BrainCircuitIcon, SparklesIcon } from "lucide-react"
import { useChat } from "@/hooks/use-chat"

export function ChatPanel() {
  const session = useActiveSession()
  const activeTab = useAppStore((state) => state.activeTab)
  const setActiveTab = useAppStore((state) => state.setActiveTab)
  const scrollRef = useRef<HTMLDivElement>(null)
  const { submitForm } = useChat()
  const prevMessageCountRef = useRef(0)

  // Auto-scroll only on NEW messages, not on message updates (like RAG sources being added)
  useEffect(() => {
    const currentMessageCount = session?.messages?.length || 0
    
    // Only scroll if this is truly a new message (count increased)
    if (currentMessageCount > prevMessageCountRef.current && scrollRef.current) {
      // Small delay to ensure DOM is updated
      setTimeout(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight
        }
      }, 50)
    }
    
    prevMessageCountRef.current = currentMessageCount
  }, [session?.messages?.length])

  if (!session) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="h-16 w-16 rounded-full gradient-primary flex items-center justify-center mb-4">
          <SparklesIcon className="h-8 w-8 text-primary-foreground" />
        </div>
        <h2 className="text-xl font-semibold mb-2">Welcome to AegisOps</h2>
        <p className="text-muted-foreground max-w-md">
          Select a session from the sidebar or create a new one to start working with the AI agent.
        </p>
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
      <ConnectionStatus />

      <SessionClosedBanner />

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "conversation" | "analysis")}
        className="flex-1 flex flex-col min-h-0 overflow-hidden"
      >
        <div className="border-b border-border px-4 flex-shrink-0">
          <TabsList className="h-10 bg-transparent">
            <TabsTrigger value="conversation" className="data-[state=active]:bg-muted gap-2">
              <MessageCircleIcon className="h-4 w-4" />
              Conversation
            </TabsTrigger>
            <TabsTrigger value="analysis" className="data-[state=active]:bg-muted gap-2">
              <BrainCircuitIcon className="h-4 w-4" />
              Analysis & References
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="conversation" className="flex-1 flex flex-col m-0 data-[state=inactive]:hidden min-h-0 overflow-hidden">
          <div 
            ref={scrollRef}
            className="flex-1 overflow-y-auto min-h-0"
          >
            <div className="p-4 space-y-6 pb-4">
              {session.messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                    <MessageCircleIcon className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <h3 className="text-sm font-medium mb-1">No messages yet</h3>
                  <p className="text-xs text-muted-foreground">
                    Start the conversation by describing your issue or request.
                  </p>
                </div>
              ) : (
                session.messages.map((message) => (
                  <div key={message.id}>
                    {/* Show thinking/chain of thought before the agent message */}
                    {message.role === "agent" && message.thinking && (
                      <div className="mb-4 p-3 rounded-lg bg-muted/50 border border-border/50">
                        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-2">
                          <SparklesIcon className="h-3 w-3" />
                          Chain of Thought
                        </p>
                        <p className="text-sm text-foreground/80 whitespace-pre-wrap">{message.thinking}</p>
                      </div>
                    )}
                    <ChatMessage 
                      message={message} 
                      sessionId={session.id}
                      onFormSubmit={async (formId, runId, values) => {
                        await submitForm(session.id, formId, runId, values)
                      }}
                    />
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="flex-shrink-0 border-t border-border">
            <MessageComposer />
          </div>
        </TabsContent>

        <TabsContent value="analysis" className="flex-1 m-0 data-[state=inactive]:hidden overflow-hidden">
          <AnalysisPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
