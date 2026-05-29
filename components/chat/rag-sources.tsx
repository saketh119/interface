"use client"

import { BookOpenIcon, ExternalLinkIcon, CheckCircleIcon } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface RAGSource {
  title: string
  content: string
  score: number
  source: string
  url?: string
  resolution?: string
}

interface RAGSourcesProps {
  sources: RAGSource[]
  className?: string
}

export function RAGSources({ sources, className }: RAGSourcesProps) {
  if (!sources || sources.length === 0) {
    return null
  }

  return (
    <Card className={cn("mt-4 p-4 bg-muted/30 border-primary/20", className)}>
      <div className="flex items-center gap-2 mb-3">
        <BookOpenIcon className="h-4 w-4 text-primary" />
        <h4 className="text-sm font-semibold text-foreground">
          Knowledge Base Sources
        </h4>
        <Badge variant="secondary" className="ml-auto text-xs">
          {sources.length} {sources.length === 1 ? 'source' : 'sources'}
        </Badge>
      </div>

      <div className="space-y-2">
        {sources.map((source, index) => (
          <div
            key={index}
            className="p-3 rounded-lg bg-background border border-border/50 hover:border-primary/30 transition-colors"
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h5 className="text-sm font-medium text-foreground truncate">
                    {source.title}
                  </h5>
                  {source.url && (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 flex-shrink-0"
                      title="Open source"
                    >
                      <ExternalLinkIcon className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {source.source}
                </p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Badge
                  variant={source.score > 0.8 ? "default" : "secondary"}
                  className="text-xs"
                >
                  {Math.min(100, Math.max(0, source.score * 100)).toFixed(0)}%
                </Badge>
              </div>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
              {source.content}
            </p>

            {source.resolution && (
              <div className="mt-2 pt-2 border-t border-border/50">
                <div className="flex items-start gap-2">
                  <CheckCircleIcon className="h-3 w-3 text-green-500 mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Resolution: </span>
                    {source.resolution}
                  </p>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-3 pt-3 border-t border-border/50">
        <p className="text-xs text-muted-foreground">
          💡 These sources were used to generate the response above
        </p>
      </div>
    </Card>
  )
}
