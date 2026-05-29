"use client"

import { useActiveSession } from "@/lib/store"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Card, CardContent } from "@/components/ui/card"
import { SparklesIcon } from "lucide-react"

export function ChainOfThoughtPanel() {
  const session = useActiveSession()

  // Get messages with thinking
  const messagesWithThinking = session?.messages.filter(
    (m) => m.role === "agent" && m.thinking && m.thinking.trim().length > 0,
  )

  if (!messagesWithThinking || messagesWithThinking.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
          <SparklesIcon className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="text-sm font-medium mb-1">No Chain of Thought</h3>
        <p className="text-xs text-muted-foreground max-w-[200px]">
          Agent thinking process will appear here as the agent processes your requests.
        </p>
      </div>
    )
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        {messagesWithThinking.map((message, index) => (
          <Card key={message.id} className="bg-card border-border/50">
            <CardContent className="p-4">
              <div className="mb-3">
                <p className="text-sm font-medium text-primary flex items-center gap-2">
                  <SparklesIcon className="h-4 w-4" />
                  Thinking #{index + 1}
                </p>
                <p className="text-xs text-muted-foreground">{new Date(message.timestamp).toLocaleTimeString()}</p>
              </div>
              <div className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                {message.thinking}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </ScrollArea>
  )
}
