"use client"

import { useActiveSession, useAppStore, useUser } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { LockIcon, UnlockIcon } from "lucide-react"

export function SessionClosedBanner() {
  const session = useActiveSession()
  const user = useUser()
  const updateSession = useAppStore((state) => state.updateSession)

  const canReopen = user?.role === "admin"
  const isClosed = session?.status === "closed" || session?.status === "resolved"

  if (!isClosed || !session) {
    return null
  }

  const handleReopen = () => {
    if (canReopen && session) {
      updateSession(session.id, { status: "active" })
    }
  }

  return (
    <div className="flex items-center justify-center gap-3 px-4 py-3 bg-muted border-b border-border">
      <LockIcon className="h-4 w-4 text-muted-foreground" />
      <span className="text-sm text-muted-foreground">
        This session is <strong className="font-medium text-foreground">{session.status}</strong>. No new messages can
        be sent.
      </span>
      {canReopen && (
        <Button variant="outline" size="sm" onClick={handleReopen} className="h-7 text-xs bg-transparent">
          <UnlockIcon className="h-3 w-3 mr-1" />
          Reopen Session
        </Button>
      )}
    </div>
  )
}
