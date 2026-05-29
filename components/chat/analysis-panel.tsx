"use client"

import { useActiveSession } from "@/lib/store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { BrainCircuitIcon, BookOpenIcon, ExternalLinkIcon, SparklesIcon, AlertCircleIcon } from "lucide-react"
import { ConfidentialityBadge } from "./confidentiality-badge"
import type { Reference } from "@/lib/store"

function ReferenceCard({ reference }: { reference: Reference }) {
  return (
    <Card className="bg-muted/50 border-border/50">
      <CardContent className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-medium truncate">{reference.title}</h4>
            <p className="text-xs text-muted-foreground mt-0.5">{reference.source}</p>
          </div>
          <Badge variant="secondary" className="text-xs shrink-0">
            {Math.round(reference.relevanceScore * 100)}%
          </Badge>
        </div>
        {reference.snippet && <p className="text-xs text-muted-foreground mt-2 line-clamp-2">{reference.snippet}</p>}
        {reference.url && (
          <a
            href={reference.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2"
          >
            View Source
            <ExternalLinkIcon className="h-3 w-3" />
          </a>
        )}
      </CardContent>
    </Card>
  )
}

export function AnalysisPanel() {
  const session = useActiveSession()

  // Get all messages with analysis or references
  const messagesWithAnalysis = session?.messages.filter(
    (m) => m.role === "agent" && (m.analysis || m.confidentiality || (m.references && m.references.length > 0)),
  )

  if (!messagesWithAnalysis || messagesWithAnalysis.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
          <SparklesIcon className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="text-sm font-medium mb-1">No Analysis Available</h3>
        <p className="text-xs text-muted-foreground max-w-[200px]">
          Analysis and references will appear here as the agent processes your requests.
        </p>
      </div>
    )
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        <Accordion type="multiple" defaultValue={["analysis-0"]} className="space-y-3">
          {messagesWithAnalysis.map((message, index) => (
            <AccordionItem key={message.id} value={`analysis-${index}`} className="border rounded-lg bg-card overflow-hidden">
              <AccordionTrigger className="px-4 py-3 hover:no-underline data-[state=open]:bg-muted/30">
                <div className="flex items-center gap-2 text-left">
                  <BrainCircuitIcon className="h-4 w-4 text-primary shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Analysis #{index + 1}</p>
                    <p className="text-xs text-muted-foreground">{new Date(message.timestamp).toLocaleTimeString()}</p>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent className="px-4 pb-4 pt-2 space-y-4">
                {/* Confidentiality Section */}
                {message.confidentiality && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                      Security Classification
                    </h4>
                    <ConfidentialityBadge level={message.confidentiality} score={message.confidentialityScore} />
                  </div>
                )}

                {/* Analysis Section */}
                {message.analysis && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1">
                      <BrainCircuitIcon className="h-3 w-3" />
                      Analysis & Insights
                    </h4>
                    <div className="bg-muted/30 rounded-lg p-3 border border-border/50">
                      <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{message.analysis}</p>
                    </div>
                  </div>
                )}

                {/* References Section */}
                {message.references && message.references.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1">
                      <BookOpenIcon className="h-3 w-3" />
                      References ({message.references.length})
                    </h4>
                    <div className="space-y-2">
                      {message.references.map((ref) => (
                        <ReferenceCard key={ref.id} reference={ref} />
                      ))}
                    </div>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </ScrollArea>
  )
}
