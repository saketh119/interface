"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { SessionsSidebar } from "@/components/chat/sessions-sidebar"
import { ChatHeader } from "@/components/chat/chat-header"
import { ChatPanel } from "@/components/chat/chat-panel"
import { VMConsole } from "@/components/vm-console/vm-console"
import { NewSessionDialog } from "@/components/chat/new-session-dialog"
import { useAuth } from "@/providers/auth-provider"
import { Loader2Icon } from "lucide-react"

export function AppShell() {
  const { isAuthenticated, isLoading } = useAuth()
  const router = useRouter()

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login')
    }
  }, [isLoading, isAuthenticated, router])

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2Icon className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Not authenticated - show loading while redirecting
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2Icon className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Redirecting to login...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="h-screen flex overflow-hidden bg-background">
        {/* Sessions Sidebar */}
        <SessionsSidebar />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <ChatHeader />

          {/* Chat + VM Console */}
          <div className="flex-1 flex min-h-0">
            <ChatPanel />
            <VMConsole />
          </div>
        </div>
      </div>

      <NewSessionDialog />
    </>
  )
}
