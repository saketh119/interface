"use client"

import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { ShieldIcon, ShieldAlertIcon, ShieldCheckIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import type { ConfidentialityLevel } from "@/lib/store"

interface ConfidentialityBadgeProps {
  level: ConfidentialityLevel
  score?: number
  className?: string
}

const config = {
  low: {
    label: "Low",
    icon: ShieldCheckIcon,
    color: "bg-green-500/20 text-green-400 border-green-500/30",
    description: "This response contains no sensitive information.",
  },
  medium: {
    label: "Medium",
    icon: ShieldIcon,
    color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    description: "This response may contain internal operational details.",
  },
  high: {
    label: "High",
    icon: ShieldAlertIcon,
    color: "bg-red-500/20 text-red-400 border-red-500/30",
    description: "This response contains sensitive infrastructure or security information.",
  },
}

export function ConfidentialityBadge({ level, score, className }: ConfidentialityBadgeProps) {
  // Safety check: default to 'low' if level is undefined or invalid
  const safeLevel = level && config[level] ? level : 'low'
  const { label, icon: Icon, color, description } = config[safeLevel]

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className={cn(color, "flex items-center gap-1 cursor-help text-xs", className)}>
            <Icon className="h-3 w-3" />
            <span>{label}</span>
            {score !== undefined && <span className="opacity-70">({Math.round(score * 100)}%)</span>}
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs">
          <p className="font-medium mb-1">Confidentiality: {label}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
          {score !== undefined && <p className="text-xs mt-1">Confidence Score: {Math.round(score * 100)}%</p>}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
