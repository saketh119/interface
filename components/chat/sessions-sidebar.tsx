"use client"

import { useAppStore, useUser } from "@/lib/store"
import { useSessions } from "@/hooks/use-sessions"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Input } from "@/components/ui/input"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  PlusIcon,
  SearchIcon,
  ServerIcon,
  GitBranchIcon,
  AlertCircleIcon,
  HelpCircleIcon,
  ShieldIcon,
  Loader2Icon,
  Trash2Icon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useState } from "react"
import type { Session } from "@/lib/store"
import { useToast } from "@/hooks/use-toast"

const typeIcons = {
  "service-request": ServerIcon,
  "change-request": GitBranchIcon,
  incident: AlertCircleIcon,
  problem: HelpCircleIcon,
}

const statusColors = {
  active: "bg-green-500",
  pending: "bg-yellow-500",
  resolved: "bg-blue-500",
  closed: "bg-muted-foreground",
  escalated: "bg-red-500",
}

function SessionItem({
  session,
  isActive,
  onClick,
  onDelete,
}: {
  session: Session
  isActive: boolean
  onClick: () => void
  onDelete: (e: React.MouseEvent) => void
}) {
  const TypeIcon = typeIcons[session.type]

  return (
    <div
      className={cn(
        "relative w-full flex items-center gap-2 p-2.5 rounded-lg transition-all group cursor-pointer",
        "hover:bg-sidebar-accent",
        isActive && "bg-sidebar-accent",
      )}
      onClick={onClick}
    >
      {/* Icon with status indicator */}
      <div className="relative flex-shrink-0">
        <TypeIcon className="h-4 w-4 text-muted-foreground" />
        <span className={cn("absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full", statusColors[session.status])} />
      </div>

      {/* Session content */}
      <div className="flex-1 min-w-0 pr-2">
        <p className="text-sm font-medium text-sidebar-foreground line-clamp-1">{session.title}</p>
        <span className="text-xs text-muted-foreground">{new Date(session.updatedAt).toLocaleDateString()}</span>
      </div>

      {/* Delete button - always visible with red color */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "h-7 w-7 flex-shrink-0",
                "text-destructive hover:text-destructive hover:bg-destructive/10"
              )}
              onClick={(e) => {
                e.stopPropagation()
                onDelete(e)
              }}
            >
              <Trash2Icon className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Delete session</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}

export function SessionsSidebar() {
  const { sessions, isLoading, error, loadSessions, deleteSession } = useSessions()
  const activeSessionId = useAppStore((state) => state.activeSessionId)
  const setActiveSession = useAppStore((state) => state.setActiveSession)
  const sidebarOpen = useAppStore((state) => state.sidebarOpen)
  const setNewSessionDialogOpen = useAppStore((state) => state.setNewSessionDialogOpen)
  const user = useUser()
  const { toast } = useToast()
  const [searchQuery, setSearchQuery] = useState("")
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [sessionToDelete, setSessionToDelete] = useState<Session | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const filteredSessions = sessions.filter(
    (s) =>
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.snowTicketId?.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const activeSessions = filteredSessions.filter(
    (s) => s.status === "active" || s.status === "pending" || s.status === "escalated",
  )
  const resolvedSessions = filteredSessions.filter((s) => s.status === "resolved" || s.status === "closed")

  const handleDeleteClick = (session: Session, e: React.MouseEvent) => {
    e.stopPropagation()
    setSessionToDelete(session)
    setDeleteDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!sessionToDelete) return

    setIsDeleting(true)
    try {
      await deleteSession(sessionToDelete.id)
      toast({
        title: "Session deleted",
        description: `"${sessionToDelete.title}" has been permanently deleted.`,
      })
      setDeleteDialogOpen(false)
      setSessionToDelete(null)
    } catch (error) {
      toast({
        title: "Delete failed",
        description: "Failed to delete session. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsDeleting(false)
    }
  }

  if (!sidebarOpen) return null

  return (
    <aside className="w-80 border-r border-sidebar-border bg-sidebar flex flex-col">
      {/* Logo and header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2 mb-4">
          <div className="h-8 w-8 rounded-lg gradient-primary flex items-center justify-center">
            <ShieldIcon className="h-4 w-4 text-primary-foreground" />
          </div>
          <div>
            <h2 className="font-semibold text-sidebar-foreground">AegisOps</h2>
            <p className="text-xs text-muted-foreground">AI Operations</p>
          </div>
        </div>

        <div className="relative">
          <SearchIcon className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search sessions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-9 bg-sidebar-accent border-sidebar-border"
          />
        </div>
      </div>

      {/* New session button */}
      <div className="p-3">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                className="w-full gradient-primary hover:opacity-90 transition-opacity"
                onClick={() => setNewSessionDialogOpen(true)}
              >
                <PlusIcon className="h-4 w-4 mr-2" />
                New Session
              </Button>
            </TooltipTrigger>
            <TooltipContent>Start a new AI-assisted session</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      {/* Sessions list */}
      <ScrollArea className="flex-1 px-3">
        {isLoading && (
          <div className="flex items-center justify-center py-8">
            <Loader2Icon className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="ml-2 text-sm text-muted-foreground">Loading sessions...</span>
          </div>
        )}

        {!isLoading && error && (
          <div className="text-center py-8 text-sm text-destructive">
            Failed to load sessions
            <Button variant="link" size="sm" onClick={() => loadSessions()} className="block mx-auto mt-2">
              Retry
            </Button>
          </div>
        )}

        {!isLoading && !error && sessions.length === 0 && (
          <div className="text-center py-8 text-sm text-muted-foreground">
            No sessions yet. Create one to get started!
          </div>
        )}

        {!isLoading && activeSessions.length > 0 && (
          <div className="mb-4">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">
              Active ({activeSessions.length})
            </h3>
            <div className="space-y-1">
              {activeSessions.map((session) => (
                <SessionItem
                  key={session.id}
                  session={session}
                  isActive={session.id === activeSessionId}
                  onClick={() => setActiveSession(session.id)}
                  onDelete={(e) => handleDeleteClick(session, e)}
                />
              ))}
            </div>
          </div>
        )}

        {!isLoading && resolvedSessions.length > 0 && (
          <div className="mb-4">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">
              Resolved ({resolvedSessions.length})
            </h3>
            <div className="space-y-1">
              {resolvedSessions.map((session) => (
                <SessionItem
                  key={session.id}
                  session={session}
                  isActive={session.id === activeSessionId}
                  onClick={() => setActiveSession(session.id)}
                  onDelete={(e) => handleDeleteClick(session, e)}
                />
              ))}
            </div>
          </div>
        )}
      </ScrollArea>

      {/* User info footer */}
      <div className="p-3 border-t border-sidebar-border">
        <div className="flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-muted-foreground">
          <div
            className={cn(
              "h-2 w-2 rounded-full",
              user?.role === "admin" ? "bg-red-500" : user?.role === "operator" ? "bg-green-500" : "bg-blue-500",
            )}
          />
          <span className="capitalize">{user?.role}</span>
          <span className="text-muted-foreground/50">•</span>
          <span>{user?.name}</span>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Session?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{sessionToDelete?.title}"? This will permanently delete the session and
              all its messages. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2Icon className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  )
}
