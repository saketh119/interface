import { create } from "zustand"

// Types
export type UserRole = "viewer" | "operator" | "admin"

export type ConfidentialityLevel = "low" | "medium" | "high"

export type SessionStatus = "active" | "pending" | "resolved" | "closed" | "escalated"

export type MessageRole = "user" | "agent"

export type FeedbackType = "positive" | "negative" | null

export interface Message {
  id: string
  role: MessageRole
  content: string
  timestamp: Date
  confidentiality?: ConfidentialityLevel
  confidentialityScore?: number
  feedback?: FeedbackType
  feedbackComment?: string
  feedbackSensitive?: boolean
  isStreaming?: boolean
  analysis?: string
  thinking?: string  // Chain of thought - thinking process
  references?: Reference[]
  ragSources?: RAGSource[]  // RAG knowledge base sources
  agentType?: string  // Agent type that generated this message
  approval?: any  // Approval data if message requires approval
  form?: {  // Dynamic form data if parameters are missing
    form_id: string
    run_id: string
    title: string
    description?: string
    fields: Array<{
      name: string
      label: string
      type: 'text' | 'number' | 'select' | 'multiselect' | 'textarea' | 'boolean' | 'date' | 'datetime'
      required: boolean
      default?: any
      options?: string[]
      validation?: Record<string, any>
      description?: string
      placeholder?: string
      help_text?: string
    }>
    status: 'pending' | 'submitted'
  }
}

export interface RAGSource {
  title: string
  content: string
  score: number
  source: string
  url?: string
  resolution?: string
}

export interface Reference {
  id: string
  title: string
  source: string
  url?: string
  snippet?: string
  relevanceScore: number
}

export interface Session {
  id: string
  title: string
  status: SessionStatus
  type: "service-request" | "change-request" | "incident" | "problem"
  createdAt: Date
  updatedAt: Date
  snowTicketId?: string
  messages: Message[]
}

export interface VMCommand {
  id: string
  command: string
  output: string
  exitCode?: number
  timestamp: Date
  isRunning?: boolean
  requiresApproval?: boolean
  requiresPassword?: boolean
  approved?: boolean
}

export interface VMState {
  isConnected: boolean
  isReconnecting: boolean
  commands: VMCommand[]
  currentPrompt?: {
    type: "password" | "approval" | "input"
    message: string
    commandId: string
  }
}

export interface SSEState {
  isConnected: boolean
  isReconnecting: boolean
  lastEventId?: string
  error?: string
}

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  avatar?: string
}

// Store interfaces
interface AuthState {
  user: User | null
  isAuthenticated: boolean
  login: (user: User) => void
  logout: () => void
}

interface SessionState {
  sessions: Session[]
  activeSessionId: string | null
  setActiveSession: (id: string | null) => void
  setSessions: (sessions: Session[]) => void
  addSession: (session: Session) => void
  updateSession: (id: string, updates: Partial<Session>) => void
  closeSession: (id: string) => void
  removeSession: (id: string) => void
  addMessage: (sessionId: string, message: Message) => void
  updateMessage: (sessionId: string, messageId: string, updates: Partial<Message>) => void
  setMessageFeedback: (
    sessionId: string,
    messageId: string,
    feedback: FeedbackType,
    comment?: string,
    sensitive?: boolean,
  ) => void
}

interface VMStoreState {
  vmState: VMState
  addCommand: (command: VMCommand) => void
  updateCommand: (id: string, updates: Partial<VMCommand>) => void
  setPrompt: (prompt: VMState["currentPrompt"] | undefined) => void
  setConnected: (connected: boolean) => void
  setReconnecting: (reconnecting: boolean) => void
  clearCommands: () => void
}

interface SSEStoreState {
  sseState: SSEState
  setSSEConnected: (connected: boolean) => void
  setSSEReconnecting: (reconnecting: boolean) => void
  setSSEError: (error: string | undefined) => void
  setLastEventId: (id: string) => void
}

interface UIState {
  sidebarOpen: boolean
  vmPanelOpen: boolean
  activeTab: "conversation" | "analysis"
  newSessionDialogOpen: boolean
  toggleSidebar: () => void
  toggleVMPanel: () => void
  setActiveTab: (tab: "conversation" | "analysis") => void
  setNewSessionDialogOpen: (open: boolean) => void
}

// Combined store
interface AppStore extends AuthState, SessionState, VMStoreState, SSEStoreState, UIState {}

// Mock data
const mockUser: User = {
  id: "1",
  name: "Alex Johnson",
  email: "alex.johnson@company.com",
  role: "operator",
  avatar: "/professional-avatar.png",
}

const mockSessions: Session[] = [
  {
    id: "1",
    title: "Kubernetes Pod Scaling Issue",
    status: "active",
    type: "incident",
    createdAt: new Date(Date.now() - 3600000),
    updatedAt: new Date(),
    snowTicketId: "INC0012345",
    messages: [
      {
        id: "m1",
        role: "user",
        content: "The production kubernetes cluster is experiencing high CPU usage and pods are not scaling properly.",
        timestamp: new Date(Date.now() - 3500000),
      },
      {
        id: "m2",
        role: "agent",
        content:
          "I understand you're experiencing a Kubernetes scaling issue in production. Let me analyze the situation.\n\n**Initial Assessment:**\n- Checking HPA (Horizontal Pod Autoscaler) configuration\n- Analyzing CPU metrics from Prometheus\n- Reviewing recent deployment changes\n\nI've identified that the HPA is configured with a CPU threshold of 80%, but current metrics show sustained 95% utilization. The scaling isn't triggering because the metrics-server has a connection issue.",
        timestamp: new Date(Date.now() - 3400000),
        confidentiality: "medium",
        confidentialityScore: 0.65,
        analysis:
          "Root cause analysis suggests metrics-server connectivity issue preventing proper HPA function. Recommended action: Restart metrics-server deployment and verify network policies.",
        references: [
          {
            id: "r1",
            title: "Kubernetes HPA Troubleshooting Guide",
            source: "Internal KB",
            snippet: "When HPA fails to scale, first verify metrics-server health...",
            relevanceScore: 0.92,
          },
          {
            id: "r2",
            title: "Previous INC0011234 - Similar HPA Issue",
            source: "ServiceNow",
            snippet: "Resolved by restarting metrics-server pod",
            relevanceScore: 0.87,
          },
        ],
      },
    ],
  },
  {
    id: "2",
    title: "New VM Provisioning Request",
    status: "pending",
    type: "service-request",
    createdAt: new Date(Date.now() - 86400000),
    updatedAt: new Date(Date.now() - 43200000),
    snowTicketId: "SCTASK0098765",
    messages: [],
  },
  {
    id: "3",
    title: "Database Migration CR",
    status: "resolved",
    type: "change-request",
    createdAt: new Date(Date.now() - 172800000),
    updatedAt: new Date(Date.now() - 86400000),
    snowTicketId: "CHG0054321",
    messages: [],
  },
]

const mockVMCommands: VMCommand[] = [
  {
    id: "cmd1",
    command: "kubectl get pods -n production",
    output: `NAME                              READY   STATUS    RESTARTS   AGE
api-server-7d8f9b6c5d-4xk2m       1/1     Running   0          2h
api-server-7d8f9b6c5d-8nm3p       1/1     Running   0          2h
metrics-server-6c49f89d7b-9pq4r   0/1     Error     5          45m`,
    exitCode: 0,
    timestamp: new Date(Date.now() - 300000),
  },
  {
    id: "cmd2",
    command: "kubectl describe pod metrics-server-6c49f89d7b-9pq4r -n kube-system",
    output: `Name:         metrics-server-6c49f89d7b-9pq4r
Namespace:    kube-system
Status:       Failed
Conditions:
  Type              Status
  Initialized       True
  Ready             False
  ContainersReady   False
Events:
  Warning  FailedMount  2m  kubelet  MountVolume.SetUp failed for volume "tmp-dir"`,
    exitCode: 0,
    timestamp: new Date(Date.now() - 240000),
  },
]

export const useAppStore = create<AppStore>((set, _get) => ({
  // Auth state - start unauthenticated (no mock data in production)
  user: null,
  isAuthenticated: false,
  login: (user) => set({ user, isAuthenticated: true }),
  logout: () => set({ user: null, isAuthenticated: false }),

  // Session state - start empty, load from API
  sessions: [],
  activeSessionId: null,
  setActiveSession: (id) => set({ activeSessionId: id }),
  setSessions: (sessions) => set({ sessions }),
  addSession: (session) =>
    set((state) => ({
      sessions: [session, ...state.sessions],
      activeSessionId: session.id,
    })),
  updateSession: (id, updates) =>
    set((state) => ({
      sessions: state.sessions.map((s) => (s.id === id ? { ...s, ...updates } : s)),
    })),
  closeSession: (id) =>
    set((state) => ({
      sessions: state.sessions.map((s) => (s.id === id ? { ...s, status: "closed" as SessionStatus } : s)),
    })),
  removeSession: (id) =>
    set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== id),
    })),
  addMessage: (sessionId, message) =>
    set((state) => ({
      sessions: state.sessions.map((s) => (s.id === sessionId ? { ...s, messages: [...s.messages, message] } : s)),
    })),
  updateMessage: (sessionId, messageId, updates) =>
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              messages: s.messages.map((m) => (m.id === messageId ? { ...m, ...updates } : m)),
            }
          : s,
      ),
    })),
  setMessageFeedback: (sessionId, messageId, feedback, comment, sensitive) =>
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              messages: s.messages.map((m) =>
                m.id === messageId ? { ...m, feedback, feedbackComment: comment, feedbackSensitive: sensitive } : m,
              ),
            }
          : s,
      ),
    })),

  // VM state - start empty
  vmState: {
    isConnected: false,
    isReconnecting: false,
    commands: [],
    currentPrompt: undefined,
  },
  addCommand: (command) =>
    set((state) => ({
      vmState: {
        ...state.vmState,
        commands: [...state.vmState.commands, command],
      },
    })),
  updateCommand: (id, updates) =>
    set((state) => ({
      vmState: {
        ...state.vmState,
        commands: state.vmState.commands.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      },
    })),
  setPrompt: (prompt) =>
    set((state) => ({
      vmState: { ...state.vmState, currentPrompt: prompt },
    })),
  setConnected: (connected) =>
    set((state) => ({
      vmState: { ...state.vmState, isConnected: connected },
    })),
  setReconnecting: (reconnecting) =>
    set((state) => ({
      vmState: { ...state.vmState, isReconnecting: reconnecting },
    })),
  clearCommands: () =>
    set((state) => ({
      vmState: { ...state.vmState, commands: [] },
    })),

  sseState: {
    isConnected: true,
    isReconnecting: false,
  },
  setSSEConnected: (connected) =>
    set((state) => ({
      sseState: { ...state.sseState, isConnected: connected, error: undefined },
    })),
  setSSEReconnecting: (reconnecting) =>
    set((state) => ({
      sseState: { ...state.sseState, isReconnecting: reconnecting },
    })),
  setSSEError: (error) =>
    set((state) => ({
      sseState: { ...state.sseState, error },
    })),
  setLastEventId: (id) =>
    set((state) => ({
      sseState: { ...state.sseState, lastEventId: id },
    })),

  // UI state
  sidebarOpen: true,
  vmPanelOpen: true,
  activeTab: "conversation",
  newSessionDialogOpen: false,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  toggleVMPanel: () => set((state) => ({ vmPanelOpen: !state.vmPanelOpen })),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setNewSessionDialogOpen: (open) => set({ newSessionDialogOpen: open }),
}))

// Selector hooks for performance
export const useUser = () => useAppStore((state) => state.user)
export const useIsAuthenticated = () => useAppStore((state) => state.isAuthenticated)
export const useActiveSession = () => {
  const sessions = useAppStore((state) => state.sessions)
  const activeId = useAppStore((state) => state.activeSessionId)
  return sessions.find((s) => s.id === activeId)
}
export const useSessions = () => useAppStore((state) => state.sessions)
export const useVMState = () => useAppStore((state) => state.vmState)
export const useSSEState = () => useAppStore((state) => state.sseState)
export const useUIState = () =>
  useAppStore((state) => ({
    sidebarOpen: state.sidebarOpen,
    vmPanelOpen: state.vmPanelOpen,
    activeTab: state.activeTab,
    newSessionDialogOpen: state.newSessionDialogOpen,
  }))
