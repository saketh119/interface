"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { useAppStore } from "@/lib/store"
import { ThumbsUpIcon, ThumbsDownIcon, MessageSquareIcon, ShieldAlertIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import type { FeedbackType } from "@/lib/store"

interface MessageFeedbackProps {
  sessionId: string
  messageId: string
  currentFeedback?: FeedbackType
  currentComment?: string
  currentSensitive?: boolean
}

export function MessageFeedback({
  sessionId,
  messageId,
  currentFeedback,
  currentComment,
  currentSensitive,
}: MessageFeedbackProps) {
  const setMessageFeedback = useAppStore((state) => state.setMessageFeedback)
  const [comment, setComment] = useState(currentComment || "")
  const [isSensitive, setIsSensitive] = useState(currentSensitive || false)
  const [isOpen, setIsOpen] = useState(false)

  const handleFeedback = (feedback: FeedbackType) => {
    if (currentFeedback === feedback) {
      // Toggle off if clicking same feedback
      setMessageFeedback(sessionId, messageId, null)
    } else {
      setMessageFeedback(sessionId, messageId, feedback, comment || undefined, isSensitive)
    }
  }

  const handleCommentSubmit = () => {
    if (currentFeedback) {
      setMessageFeedback(sessionId, messageId, currentFeedback, comment, isSensitive)
    }
    setIsOpen(false)
  }

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => handleFeedback("positive")}
        className={cn("h-7 w-7 p-0", currentFeedback === "positive" && "text-green-500 bg-green-500/10")}
      >
        <ThumbsUpIcon className="h-3.5 w-3.5" />
        <span className="sr-only">Helpful</span>
      </Button>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => handleFeedback("negative")}
        className={cn("h-7 w-7 p-0", currentFeedback === "negative" && "text-red-500 bg-red-500/10")}
      >
        <ThumbsDownIcon className="h-3.5 w-3.5" />
        <span className="sr-only">Not helpful</span>
      </Button>

      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className={cn("h-7 w-7 p-0", currentComment && "text-primary bg-primary/10")}
          >
            <MessageSquareIcon className="h-3.5 w-3.5" />
            <span className="sr-only">Add comment</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80" align="end">
          <div className="space-y-4">
            <h4 className="text-sm font-medium">Add Feedback Comment</h4>
            <Textarea
              placeholder="What could be improved?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="min-h-[80px] resize-none"
            />

            <div className="flex items-start gap-2 p-2 rounded-md bg-muted/50">
              <Checkbox
                id="sensitive"
                checked={isSensitive}
                onCheckedChange={(checked) => setIsSensitive(checked === true)}
                className="mt-0.5"
              />
              <div className="flex-1">
                <Label htmlFor="sensitive" className="text-sm font-medium flex items-center gap-1.5 cursor-pointer">
                  <ShieldAlertIcon className="h-3.5 w-3.5 text-yellow-500" />
                  Contains sensitive information
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5">Flag if your feedback contains confidential data</p>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleCommentSubmit}>
                Submit
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {currentSensitive && (
        <span className="ml-1">
          <ShieldAlertIcon className="h-3.5 w-3.5 text-yellow-500" />
        </span>
      )}
    </div>
  )
}
