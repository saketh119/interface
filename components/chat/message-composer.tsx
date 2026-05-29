"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { useActiveSession, useAppStore, useUser } from "@/lib/store"
import { useChat } from "@/hooks/use-chat"
import { SendIcon, PaperclipIcon, MicIcon, StopCircleIcon, AlertTriangleIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function MessageComposer() {
  const session = useActiveSession()
  const user = useUser()
  const { sendMessage, isLoading, isStreaming, cancelRun } = useChat()
  const [message, setMessage] = useState("")
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const isDisabled = session?.status === "closed" || session?.status === "resolved" || !session
  const canSend = user?.role === "operator" || user?.role === "admin"

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`
    }
  }, [message])

  const handleSend = async () => {
    if (!message.trim() || !session || isDisabled || !canSend || isLoading) return

    const content = message.trim()
    setMessage("")
    
    try {
      await sendMessage(session.id, content)
    } catch (error) {
      console.error('Failed to send message:', error)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleStop = () => {
    cancelRun()
  }

  if (!canSend) {
    return (
      <div className="border-t border-border p-4 bg-muted/50">
        <div className="flex items-center justify-center gap-2 text-muted-foreground text-sm">
          <AlertTriangleIcon className="h-4 w-4" />
          <span>You don't have permission to send messages</span>
        </div>
      </div>
    )
  }

  return (
    <div className="border-t border-border p-4 bg-card">
      {isDisabled && (
        <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg px-3 py-2">
          <AlertTriangleIcon className="h-4 w-4" />
          <span>This session is {session?.status}. No new messages can be sent.</span>
        </div>
      )}

      <div className={cn("relative flex items-end gap-2", isDisabled && "opacity-50 pointer-events-none")}>
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe your issue or request..."
            disabled={isDisabled || isStreaming}
            className={cn(
              "min-h-[44px] max-h-[200px] resize-none pr-24",
              "bg-muted/50 border-border focus:border-primary",
            )}
            rows={1}
          />
          <div className="absolute right-2 bottom-2 flex items-center gap-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7" disabled={isDisabled}>
                    <PaperclipIcon className="h-4 w-4" />
                    <span className="sr-only">Attach file</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Attach file</TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7" disabled={isDisabled}>
                    <MicIcon className="h-4 w-4" />
                    <span className="sr-only">Voice input</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Voice input</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              {isStreaming ? (
                <Button
                  variant="destructive"
                  size="icon"
                  className="h-10 w-10 flex-shrink-0"
                  onClick={handleStop}
                >
                  <StopCircleIcon className="h-4 w-4" />
                  <span className="sr-only">Stop generating</span>
                </Button>
              ) : (
                <Button
                  className="h-10 w-10 flex-shrink-0 gradient-primary"
                  size="icon"
                  onClick={handleSend}
                  disabled={!message.trim() || isDisabled || isLoading}
                >
                  <SendIcon className="h-4 w-4" />
                  <span className="sr-only">Send message</span>
                </Button>
              )}
            </TooltipTrigger>
            <TooltipContent>{isStreaming ? "Stop generating" : "Send message (Enter)"}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <p className="text-xs text-muted-foreground mt-2 text-center">
        Press <kbd className="px-1.5 py-0.5 rounded bg-muted text-xs">Enter</kbd> to send,{" "}
        <kbd className="px-1.5 py-0.5 rounded bg-muted text-xs">Shift + Enter</kbd> for new line
      </p>
    </div>
  )
}
