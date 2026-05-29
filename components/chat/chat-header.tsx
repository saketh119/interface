"use client"

import { useActiveSession, useUser, useAppStore } from "@/lib/store"
import { useAuth } from "@/providers/auth-provider"
import { useChat } from "@/hooks/use-chat"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import {
  PanelLeftIcon,
  TerminalIcon,
  XCircleIcon,
  Settings2Icon,
  LogOutIcon,
  UserIcon,
  ShieldIcon,
  CheckCircle2Icon,
  ClockIcon,
  ArrowUpCircleIcon,
} from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"

const statusConfig = {
  active: {
    label: "Active",
    color: "bg-green-500/20 text-green-400 border-green-500/30",
    icon: CheckCircle2Icon,
  },
  pending: {
    label: "Pending",
    color: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    icon: ClockIcon,
  },
  resolved: {
    label: "Resolved",
    color: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    icon: CheckCircle2Icon,
  },
  closed: {
    label: "Closed",
    color: "bg-muted text-muted-foreground border-border",
    icon: XCircleIcon,
  },
  escalated: {
    label: "Escalated",
    color: "bg-red-500/20 text-red-400 border-red-500/30",
    icon: ArrowUpCircleIcon,
  },
}

const typeConfig = {
  "service-request": { label: "SR", fullLabel: "Service Request" },
  "change-request": { label: "CR", fullLabel: "Change Request" },
  incident: { label: "INC", fullLabel: "Incident" },
  problem: { label: "PRB", fullLabel: "Problem" },
}

export function ChatHeader() {
  const session = useActiveSession()
  const user = useUser()
  const { logout, isAdmin, isOperator } = useAuth()
  const { closeSession: closeSessionApi, isLoading } = useChat()
  const toggleSidebar = useAppStore((state) => state.toggleSidebar)
  const toggleVMPanel = useAppStore((state) => state.toggleVMPanel)
  const vmPanelOpen = useAppStore((state) => state.vmPanelOpen)

  const canCloseSession = isOperator || isAdmin
  const status = session?.status ? statusConfig[session.status] : null
  const type = session?.type ? typeConfig[session.type] : null
  const StatusIcon = status?.icon

  const handleCloseSession = async () => {
    if (session && canCloseSession) {
      try {
        await closeSessionApi(session.id)
      } catch (error) {
        console.error('Failed to close session:', error)
      }
    }
  }

  const handleLogout = () => {
    logout()
  }

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card px-4">
      <div className="flex items-center gap-3">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" onClick={toggleSidebar} className="h-8 w-8">
                <PanelLeftIcon className="h-4 w-4" />
                <span className="sr-only">Toggle Sidebar</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Toggle Sidebar (⌘B)</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {session && (
          <div className="flex items-center gap-3">
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold text-foreground truncate max-w-[300px]">{session.title}</h1>
                {type && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger>
                        <Badge variant="outline" className="text-xs font-mono px-1.5 py-0">
                          {type.label}
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>{type.fullLabel}</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
              {session.snowTicketId && (
                <span className="text-xs text-muted-foreground font-mono">{session.snowTicketId}</span>
              )}
            </div>

            {status && StatusIcon && (
              <Badge variant="outline" className={`${status.color} flex items-center gap-1`}>
                <StatusIcon className="h-3 w-3" />
                {status.label}
              </Badge>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        {session && session.status !== "closed" && canCloseSession && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCloseSession}
                  disabled={isLoading}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10 bg-transparent"
                >
                  <XCircleIcon className="h-4 w-4 mr-1" />
                  Close Session
                </Button>
              </TooltipTrigger>
              <TooltipContent>Close and resolve this session</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        <ThemeToggle />

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={vmPanelOpen ? "secondary" : "ghost"}
                size="icon"
                onClick={toggleVMPanel}
                className="h-8 w-8"
              >
                <TerminalIcon className="h-4 w-4" />
                <span className="sr-only">Toggle VM Console</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Toggle VM Console</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-8 w-8 rounded-full">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.avatar || "/placeholder.svg"} alt={user?.name} />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {user?.name
                    ?.split(" ")
                    .map((n) => n[0])
                    .join("")}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{user?.name}</p>
                <p className="text-xs leading-none text-muted-foreground">{user?.email}</p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <UserIcon className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <ShieldIcon className="mr-2 h-4 w-4" />
              <span>Role: {user?.role}</span>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings2Icon className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onClick={handleLogout}>
              <LogOutIcon className="mr-2 h-4 w-4" />
              <span>Log out</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
