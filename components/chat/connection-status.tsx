"use client"

import { useSSEState, useAppStore } from "@/lib/store"
import { Button } from "@/components/ui/button"
import { WifiOffIcon, RefreshCwIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export function ConnectionStatus() {
  const sseState = useSSEState()
  const setSSEConnected = useAppStore((state) => state.setSSEConnected)
  const setSSEReconnecting = useAppStore((state) => state.setSSEReconnecting)

  // Simulate reconnection
  const handleReconnect = () => {
    setSSEReconnecting(true)
    setTimeout(() => {
      setSSEReconnecting(false)
      setSSEConnected(true)
    }, 2000)
  }

  if (sseState.isConnected && !sseState.isReconnecting) {
    return null
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-2 px-3 py-2 text-sm",
        sseState.isReconnecting ? "bg-yellow-500/20 text-yellow-400" : "bg-red-500/20 text-red-400",
      )}
    >
      {sseState.isReconnecting ? (
        <>
          <RefreshCwIcon className="h-4 w-4 animate-spin" />
          <span>Reconnecting to server...</span>
        </>
      ) : (
        <>
          <WifiOffIcon className="h-4 w-4" />
          <span>Connection lost</span>
          <Button variant="ghost" size="sm" onClick={handleReconnect} className="h-6 px-2 text-xs hover:bg-red-500/20">
            <RefreshCwIcon className="h-3 w-3 mr-1" />
            Reconnect
          </Button>
        </>
      )}
    </div>
  )
}
