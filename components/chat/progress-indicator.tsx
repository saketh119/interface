"use client"

import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { CheckCircle2Icon, AlertCircleIcon, Loader2Icon, AlertTriangleIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export interface ProgressUpdate {
  current_step: number
  total_steps: number
  percentage: number
  message: string
  status: "in_progress" | "success" | "error" | "warning"
}

interface ProgressIndicatorProps {
  progress: ProgressUpdate | null
  className?: string
}

export function ProgressIndicator({ progress, className }: ProgressIndicatorProps) {
  if (!progress) return null

  const getStatusIcon = () => {
    switch (progress.status) {
      case "success":
        return <CheckCircle2Icon className="h-4 w-4 text-green-500" />
      case "error":
        return <AlertCircleIcon className="h-4 w-4 text-destructive" />
      case "warning":
        return <AlertTriangleIcon className="h-4 w-4 text-yellow-500" />
      case "in_progress":
      default:
        return <Loader2Icon className="h-4 w-4 text-primary animate-spin" />
    }
  }

  const getStatusColor = () => {
    switch (progress.status) {
      case "success":
        return "text-green-600 dark:text-green-400"
      case "error":
        return "text-destructive"
      case "warning":
        return "text-yellow-600 dark:text-yellow-400"
      case "in_progress":
      default:
        return "text-primary"
    }
  }

  const getProgressColor = () => {
    switch (progress.status) {
      case "success":
        return "bg-green-500"
      case "error":
        return "bg-destructive"
      case "warning":
        return "bg-yellow-500"
      case "in_progress":
      default:
        return "bg-primary"
    }
  }

  return (
    <div className={cn("space-y-2 p-4 rounded-lg border bg-card", className)}>
      <div className="flex items-center gap-2">
        {getStatusIcon()}
        <span className={cn("text-sm font-medium", getStatusColor())}>
          {progress.message}
        </span>
      </div>

      {progress.total_steps > 0 && (
        <>
          <Progress 
            value={progress.percentage} 
            className="h-2"
            indicatorClassName={getProgressColor()}
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              Step {progress.current_step} of {progress.total_steps}
            </span>
            <span>{progress.percentage}%</span>
          </div>
        </>
      )}

      {progress.status === "error" && (
        <Alert variant="destructive" className="mt-2">
          <AlertCircleIcon className="h-4 w-4" />
          <AlertDescription>
            An error occurred during processing. Please try again or contact support if the issue persists.
          </AlertDescription>
        </Alert>
      )}

      {progress.status === "warning" && (
        <Alert className="mt-2 border-yellow-500/50 bg-yellow-50 dark:bg-yellow-950/20">
          <AlertTriangleIcon className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-800 dark:text-yellow-200">
            {progress.message}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
