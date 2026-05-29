"use client"

import { useState, useRef, useEffect, memo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useVMState, useAppStore, useUser, useIsAuthenticated } from "@/lib/store"
import { cn, maskSecrets, containsSecrets } from "@/lib/utils"
import {
  TerminalIcon,
  WifiIcon,
  WifiOffIcon,
  RefreshCwIcon,
  TrashIcon,
  CheckIcon,
  XIcon,
  EyeOffIcon,
  AlertTriangleIcon,
  ShieldAlertIcon,
  CopyIcon,
  CheckCircleIcon,
  XCircleIcon,
  LoaderIcon,
} from "lucide-react"

// Parse and colorize terminal output
function colorizeOutput(output: string): React.ReactNode[] {
  const lines = output.split('\n')
  
  return lines.map((line, idx) => {
    // Kubernetes status colors
    if (line.includes('Running')) {
      return <span key={idx} className="text-green-400">{line}{'\n'}</span>
    }
    if (line.includes('CrashLoopBackOff') || line.includes('Error') || line.includes('Failed')) {
      return <span key={idx} className="text-red-400">{line}{'\n'}</span>
    }
    if (line.includes('Pending') || line.includes('Warning')) {
      return <span key={idx} className="text-yellow-400">{line}{'\n'}</span>
    }
    if (line.includes('Completed') || line.includes('Succeeded')) {
      return <span key={idx} className="text-green-400">{line}{'\n'}</span>
    }
    // Headers (usually CAPS or dashes)
    if (line.match(/^[A-Z\s-]+$/) || line.startsWith('NAME') || line.startsWith('---')) {
      return <span key={idx} className="text-blue-400 font-semibold">{line}{'\n'}</span>
    }
    // Timestamps and dates
    if (line.match(/^\d{4}-\d{2}-\d{2}/) || line.match(/^\d+[smh]\s+ago/)) {
      return <span key={idx} className="text-cyan-400">{line}{'\n'}</span>
    }
    // Log levels
    if (line.includes('[ERROR]') || line.startsWith('E0') || line.startsWith('F0')) {
      return <span key={idx} className="text-red-400">{line}{'\n'}</span>
    }
    if (line.includes('[WARN]') || line.startsWith('W0')) {
      return <span key={idx} className="text-yellow-400">{line}{'\n'}</span>
    }
    if (line.includes('[INFO]') || line.startsWith('I0')) {
      return <span key={idx} className="text-blue-300">{line}{'\n'}</span>
    }
    // IP addresses
    if (line.match(/\d+\.\d+\.\d+\.\d+/)) {
      const parts = line.split(/(\d+\.\d+\.\d+\.\d+)/g)
      return (
        <span key={idx}>
          {parts.map((part, i) => 
            part.match(/^\d+\.\d+\.\d+\.\d+$/) 
              ? <span key={i} className="text-cyan-300">{part}</span>
              : part
          )}
          {'\n'}
        </span>
      )
    }
    // Default
    return <span key={idx} className="text-gray-300">{line}{'\n'}</span>
  })
}

const CommandOutput = memo(({ command }: { command: (typeof useVMState extends () => infer R ? R : never)["commands"][0] }) => {
  const [copied, setCopied] = useState(false)
  
  const hasError =
    command.output.toLowerCase().includes("error") ||
    command.output.toLowerCase().includes("failed") ||
    (command.exitCode !== undefined && command.exitCode !== 0)

  const maskedOutput = maskSecrets(command.output)
  const hasSecrets = containsSecrets(command.output)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(command.output)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="rounded-lg border border-border/30 bg-[#0d1117] overflow-hidden">
      {/* Command header */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#161b22] border-b border-border/20">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="text-green-400 font-mono text-xs">$</span>
          <code className="text-emerald-300 font-mono text-xs truncate">
            {command.command}
          </code>
          {command.isRunning && (
            <LoaderIcon className="h-3 w-3 text-blue-400 animate-spin flex-shrink-0" />
          )}
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {command.exitCode !== undefined && (
            <Badge 
              variant="outline" 
              className={cn(
                "text-[10px] px-1.5 py-0",
                command.exitCode === 0 
                  ? "text-green-400 border-green-400/30" 
                  : "text-red-400 border-red-400/30"
              )}
            >
              {command.exitCode === 0 ? (
                <CheckCircleIcon className="h-2.5 w-2.5 mr-1" />
              ) : (
                <XCircleIcon className="h-2.5 w-2.5 mr-1" />
              )}
              {command.exitCode}
            </Badge>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
          >
            {copied ? (
              <CheckIcon className="h-3 w-3 text-green-400" />
            ) : (
              <CopyIcon className="h-3 w-3" />
            )}
          </Button>
        </div>
      </div>
      
      {/* Secrets warning */}
      {hasSecrets && (
        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-500/10 border-b border-yellow-500/20">
          <ShieldAlertIcon className="h-3 w-3 text-yellow-500" />
          <span className="text-yellow-500 text-[10px]">Sensitive content masked</span>
        </div>
      )}
      
      {/* Output content */}
      <div className="p-3 overflow-x-auto">
        <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap">
          {colorizeOutput(maskedOutput)}
        </pre>
      </div>
    </div>
  )
})
CommandOutput.displayName = 'CommandOutput'

export function VMConsole() {
  const vmState = useVMState()
  const user = useUser()
  const isAuthenticated = useIsAuthenticated()
  const setPrompt = useAppStore((state) => state.setPrompt)
  const setConnected = useAppStore((state) => state.setConnected)
  const setReconnecting = useAppStore((state) => state.setReconnecting)
  const clearCommands = useAppStore((state) => state.clearCommands)
  const addCommand = useAppStore((state) => state.addCommand)
  const vmPanelOpen = useAppStore((state) => state.vmPanelOpen)

  const [passwordInput, setPasswordInput] = useState("")
  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const hasAutoConnected = useRef(false)

  const canApprove = user?.role === "operator" || user?.role === "admin"

  // Auto-connect VM console when user is authenticated
  useEffect(() => {
    if (isAuthenticated && !vmState.isConnected && !vmState.isReconnecting && !hasAutoConnected.current) {
      hasAutoConnected.current = true
      setReconnecting(true)
      setTimeout(() => {
        setReconnecting(false)
        setConnected(true)
      }, 1500)
    }
  }, [isAuthenticated, vmState.isConnected, vmState.isReconnecting, setConnected, setReconnecting])

  // Auto-scroll on new commands
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [vmState.commands])

  const handleReconnect = () => {
    setReconnecting(true)
    setTimeout(() => {
      setReconnecting(false)
      setConnected(true)
    }, 2000)
  }

  const handlePasswordSubmit = () => {
    if (!passwordInput || !vmState.currentPrompt) return
    addCommand({
      id: `cmd-${Date.now()}`,
      command: "[Authenticated Command Execution]",
      output: "Authentication successful. Executing privileged command...",
      timestamp: new Date(),
      isRunning: true,
    })
    setPasswordInput("")
    setPrompt(undefined)
  }

  const handleApproval = (approved: boolean) => {
    if (!vmState.currentPrompt) return
    
    // Send approval response to backend
    const approvalId = vmState.currentPrompt.commandId
    
    // Call API to respond to approval
    fetch(`/api/approvals/${approvalId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approved,
        comment: approved ? 'Approved via VM Console' : 'Rejected via VM Console'
      })
    }).catch(err => console.error('Failed to send approval:', err))
    
    addCommand({
      id: `cmd-${Date.now()}`,
      command: approved ? "[Command Approved]" : "[Command Rejected]",
      output: approved ? "✅ Approval granted. Proceeding with execution..." : "❌ Execution cancelled by operator.",
      timestamp: new Date(),
      exitCode: approved ? 0 : 1,
    })
    setApprovalDialogOpen(false)
    setPrompt(undefined)
  }

  const demoApprovalPrompt = () => {
    setPrompt({
      type: "approval",
      message: "kubectl delete pod metrics-server-6c49f89d7b-9pq4r -n kube-system",
      commandId: "demo-cmd",
    })
    setApprovalDialogOpen(true)
  }

  if (!vmPanelOpen) return null

  return (
    <div className="w-[420px] border-l border-border bg-[#0d1117] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50 bg-[#161b22]">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-primary/10">
            <TerminalIcon className="h-4 w-4 text-primary" />
          </div>
          <div>
            <span className="text-sm font-semibold text-foreground">VM Console</span>
            <p className="text-[10px] text-muted-foreground">Real-time command execution</p>
          </div>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "text-xs font-medium",
            vmState.isConnected 
              ? "text-green-400 border-green-400/30 bg-green-400/5" 
              : "text-red-400 border-red-400/30 bg-red-400/5",
          )}
        >
          {vmState.isReconnecting ? (
            <>
              <RefreshCwIcon className="h-3 w-3 mr-1.5 animate-spin" />
              Connecting
            </>
          ) : vmState.isConnected ? (
            <>
              <WifiIcon className="h-3 w-3 mr-1.5" />
              Connected
            </>
          ) : (
            <>
              <WifiOffIcon className="h-3 w-3 mr-1.5" />
              Offline
            </>
          )}
        </Badge>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-border/30 bg-[#161b22]/50">
        {!vmState.isConnected && !vmState.isReconnecting && (
          <Button variant="ghost" size="sm" onClick={handleReconnect} className="h-7 text-xs">
            <RefreshCwIcon className="h-3 w-3 mr-1.5" />
            Reconnect
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={clearCommands} className="h-7 text-xs text-muted-foreground hover:text-foreground">
          <TrashIcon className="h-3 w-3 mr-1.5" />
          Clear
        </Button>
        {canApprove && (
          <Button variant="ghost" size="sm" onClick={demoApprovalPrompt} className="h-7 text-xs ml-auto text-yellow-500 hover:text-yellow-400">
            <AlertTriangleIcon className="h-3 w-3 mr-1.5" />
            Demo
          </Button>
        )}
      </div>

      {/* Console output */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <div 
          ref={scrollRef}
          className="h-full overflow-y-auto scrollbar-thin scrollbar-thumb-gray-700 scrollbar-track-transparent"
        >
          <div className="p-3 space-y-3">
            {vmState.commands.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="p-3 rounded-full bg-muted/10 mb-3">
                  <TerminalIcon className="h-6 w-6 text-muted-foreground/50" />
                </div>
                <p className="text-sm text-muted-foreground">No commands executed</p>
                <p className="text-xs text-muted-foreground/60 mt-1">
                  Commands will appear here when the agent executes them
                </p>
              </div>
            ) : (
              vmState.commands.map((cmd) => <CommandOutput key={cmd.id} command={cmd} />)
            )}
          </div>
        </div>
      </div>

      {/* Password prompt */}
      {vmState.currentPrompt?.type === "password" && (
        <div className="p-3 border-t border-border/30 bg-[#161b22]">
          <div className="flex items-center gap-2 mb-2 text-yellow-500 text-xs">
            <EyeOffIcon className="h-3 w-3" />
            <span>Password required for privileged operation</span>
          </div>
          <div className="flex gap-2">
            <Input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Enter password..."
              className="h-8 text-xs font-mono bg-[#0d1117] border-border/30"
              disabled={!canApprove}
            />
            <Button size="sm" onClick={handlePasswordSubmit} disabled={!passwordInput || !canApprove} className="h-8">
              Submit
            </Button>
          </div>
          {!canApprove && (
            <p className="text-xs text-muted-foreground mt-2">You don't have permission to approve this action.</p>
          )}
        </div>
      )}

      {/* Approval dialog */}
      <Dialog open={approvalDialogOpen} onOpenChange={setApprovalDialogOpen}>
        <DialogContent className="bg-[#161b22] border-border/50">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangleIcon className="h-5 w-5 text-yellow-500" />
              Command Approval Required
            </DialogTitle>
            <DialogDescription>
              The agent wants to execute the following command. Please review and approve or reject.
            </DialogDescription>
          </DialogHeader>

          <div className="bg-[#0d1117] rounded-lg p-3 font-mono text-sm border border-border/30">
            <code className="text-emerald-300">{vmState.currentPrompt?.message}</code>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => handleApproval(false)} disabled={!canApprove}>
              <XIcon className="h-4 w-4 mr-1" />
              Reject
            </Button>
            <Button onClick={() => handleApproval(true)} disabled={!canApprove} className="bg-green-600 hover:bg-green-700">
              <CheckIcon className="h-4 w-4 mr-1" />
              Approve
            </Button>
          </DialogFooter>

          {!canApprove && (
            <p className="text-xs text-muted-foreground text-center">
              You don't have permission to approve commands. Contact an operator or admin.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
