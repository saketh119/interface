"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { useAppStore } from "@/lib/store"
import { useChat } from "@/hooks/use-chat"
import { ServerIcon, GitBranchIcon, AlertCircleIcon, HelpCircleIcon } from "lucide-react"
import type { Session } from "@/lib/store"

const sessionTypes = [
  {
    value: "service-request",
    label: "Service Request",
    description: "Request a new service or resource",
    icon: ServerIcon,
    prefix: "SCTASK",
  },
  {
    value: "change-request",
    label: "Change Request",
    description: "Request a change to existing infrastructure",
    icon: GitBranchIcon,
    prefix: "CHG",
  },
  {
    value: "incident",
    label: "Incident",
    description: "Report an unplanned interruption or degradation",
    icon: AlertCircleIcon,
    prefix: "INC",
  },
  {
    value: "problem",
    label: "Problem",
    description: "Investigate the root cause of incidents",
    icon: HelpCircleIcon,
    prefix: "PRB",
  },
] as const

export function NewSessionDialog() {
  const open = useAppStore((state) => state.newSessionDialogOpen)
  const setOpen = useAppStore((state) => state.setNewSessionDialogOpen)
  const { createSession, isLoading } = useChat()

  const [title, setTitle] = useState("")
  const [type, setType] = useState<Session["type"]>("service-request")
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!title.trim()) return

    setError(null)

    try {
      await createSession(title.trim(), type)
      setTitle("")
      setType("service-request")
      setOpen(false)
    } catch (err) {
      setError((err as Error).message || "Failed to create session")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create New Session</DialogTitle>
          <DialogDescription>
            Start a new AI-assisted session for service requests, changes, incidents, or problems.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="title">Session Title</Label>
            <Input
              id="title"
              placeholder="Describe your issue or request..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              className="h-10"
            />
            <p className="text-xs text-muted-foreground">{title.length}/60 characters</p>
          </div>

          <div className="space-y-3">
            <Label>Session Type</Label>
            <RadioGroup
              value={type}
              onValueChange={(v) => setType(v as Session["type"])}
              className="grid grid-cols-2 gap-3"
            >
              {sessionTypes.map((sessionType) => {
                const Icon = sessionType.icon
                return (
                  <label
                    key={sessionType.value}
                    className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                      type === sessionType.value
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-muted-foreground/50"
                    }`}
                  >
                    <RadioGroupItem value={sessionType.value} className="mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{sessionType.label}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{sessionType.description}</p>
                    </div>
                  </label>
                )
              })}
            </RadioGroup>
          </div>

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!title.trim() || isLoading} className="gradient-primary">
            {isLoading ? "Creating..." : "Create Session"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
