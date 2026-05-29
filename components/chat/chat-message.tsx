"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ConfidentialityBadge } from "./confidentiality-badge"
import { MessageFeedback } from "./message-feedback"
import { MarkdownRenderer } from "@/components/ui/markdown-renderer"
import { ApprovalPanel } from "./approval-panel"
import { RAGSources } from "./rag-sources"
import { DynamicForm } from "./dynamic-form"
import { EC2ProvisioningForm } from "./ec2-provisioning-form"
import { getRequirementSchema, formatRequirementResponse } from "@/lib/requirement-parser"
import { cn } from "@/lib/utils"
import { UserIcon, SparklesIcon } from "lucide-react"
import type { Message } from "@/lib/store"
import { useChat } from "@/hooks/use-chat"

interface ChatMessageProps {
  message: Message
  sessionId: string
  onFormSubmit?: (formId: string, runId: string, values: Record<string, any>) => Promise<void>
}

// Helper function to get agent name based on type
function getAgentName(agentType?: string): string {
  switch (agentType) {
    case "conversational":
      return "Conversational Agent"
    case "devops":
      return "DevOps Agent"
    case "cloudops":
      return "CloudOps Agent"
    case "sre":
      return "SRE Agent"
    default:
      return "AegisOps Agent"
  }
}

// Maps snake_case field names (from agent messages) to EC2FormValues camelCase keys
const EC2_FIELD_MAP: Record<string, string> = {
  instance_name: 'instanceName',
  instance_type: 'instanceType',
  os_type: 'osType',
  region: 'region',
  vpc_id: 'vpcId',
  subnet_id: 'subnetId',
  volume_size: 'volumeSize',
};

/**
 * Extracts which EC2 fields the agent is asking for by scanning backtick-wrapped
 * names in the message (e.g. `vpc_id`, `region`). Returns [] when none found
 * (treated as "show all" by the form).
 */
function extractMissingEC2Fields(content: string): string[] {
  const matches = Array.from(content.matchAll(/`([a-z_]+)`/g));
  const fields = matches
    .map(m => EC2_FIELD_MAP[m[1]])
    .filter(Boolean) as string[];
  return fields;
}

export function ChatMessage({ message, sessionId, onFormSubmit }: ChatMessageProps) {
  const isAgent = message.role === "agent"
  const { sendMessage } = useChat()

  const dynamicRequirement = isAgent ? getRequirementSchema(message.content, message.agentType) : null
  const isEC2ProvisioningPrompt = isAgent &&
    message.content.includes("To continue with `AWS/EC2`") &&
    (message.content.includes("I still need") || message.content.includes("After you provide `region`"));

  const missingEC2Fields = isEC2ProvisioningPrompt ? extractMissingEC2Fields(message.content) : [];

  const handleEC2Submit = async (formattedMessage: string) => {
    await sendMessage(sessionId, formattedMessage);
  };

  return (
    <div className={cn(
      "flex gap-4 animate-fade-in",
      isAgent ? "items-start" : "items-start"
    )}>
      {/* Avatar */}
      <Avatar className={cn(
        "h-9 w-9 flex-shrink-0 ring-2 ring-offset-2 ring-offset-background",
        isAgent ? "ring-primary/30" : "ring-muted"
      )}>
        {isAgent ? (
          <AvatarFallback className="bg-gradient-to-br from-primary to-primary/70 text-primary-foreground">
            <SparklesIcon className="h-4 w-4" />
          </AvatarFallback>
        ) : (
          <>
            <AvatarImage src="/diverse-user-avatars.png" />
            <AvatarFallback className="bg-muted text-muted-foreground">
              <UserIcon className="h-4 w-4" />
            </AvatarFallback>
          </>
        )}
      </Avatar>

      {/* Message Content */}
      <div className="flex-1 space-y-2 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className={cn(
            "text-sm font-semibold",
            isAgent ? "text-primary" : "text-foreground"
          )}>
            {isAgent ? getAgentName(message.agentType) : "You"}
          </span>
          <span className="text-xs text-muted-foreground">
            {new Date(message.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          {isAgent && message.confidentiality && (
            <ConfidentialityBadge 
              level={message.confidentiality} 
              score={message.confidentialityScore} 
            />
          )}
        </div>

        {/* Message Body */}
        <div className={cn(
          "rounded-xl px-4 py-3",
          isAgent 
            ? "bg-card border border-border/50 shadow-sm" 
            : "bg-primary/10 border border-primary/20"
        )}>
          {isAgent ? (
            // Agent messages get full markdown rendering
            <div className="prose-sm">
              {/* Approval Panel - Only show when pending */}
              {message.approval && message.approval.status === 'pending' && (
                <div className="mb-4">
                  <ApprovalPanel
                    approvalId={message.approval.id}
                    step={typeof message.approval.step === 'number' ? message.approval.step : parseInt(String(message.approval.step || '0'), 10) || 0}
                    action={message.approval.action}
                    name={message.approval.name || message.approval.action}
                    prompt={message.approval.prompt}
                    timeoutSeconds={message.approval.timeoutSeconds || 300}
                    context={message.approval.context}
                  />
                </div>
              )}
              
              {/* Dynamic Form - Show when form is requested */}
              {message.form && message.form.status === 'pending' && onFormSubmit && (
                <div className="mb-4">
                  <DynamicForm
                    formId={message.form.form_id}
                    title={message.form.title}
                    description={message.form.description}
                    fields={message.form.fields}
                    onSubmit={async (values) => {
                      if (message.form) {
                        await onFormSubmit(message.form.form_id, message.form.run_id, values);
                      }
                    }}
                  />
                </div>
              )}
              
              {/* Form Confirmation - Show when submitted */}
              {message.form && message.form.status === 'submitted' && (
                <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="font-medium">Form Submitted</span>
                  </div>
                  <p className="text-sm text-blue-600 dark:text-blue-500 mt-1">
                    Processing your request with the provided information...
                  </p>
                </div>
              )}
              
              {/* Approval Confirmation - Show when approved or rejected */}
              {message.approval && message.approval.status === 'approved' && (
                <div className="mb-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                  <div className="flex items-center gap-2 text-green-700 dark:text-green-400">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="font-medium">Approval Granted</span>
                  </div>
                  <p className="text-sm text-green-600 dark:text-green-500 mt-1">
                    Step {message.approval.step}: {message.approval.name || message.approval.action} - Continuing execution...
                  </p>
                </div>
              )}
              
              {message.approval && message.approval.status === 'rejected' && (
                <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <div className="flex items-center gap-2 text-red-700 dark:text-red-400">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <span className="font-medium">Approval Rejected</span>
                  </div>
                  <p className="text-sm text-red-600 dark:text-red-500 mt-1">
                    Step {message.approval.step}: {message.approval.name || message.approval.action} - Execution cancelled
                  </p>
                </div>
              )}
              
              {dynamicRequirement ? (
                <div className="my-2">
                  <DynamicForm
                    formId="dynamic_requirement_form"
                    title={dynamicRequirement?.title || "Configuration Form"}
                    fields={dynamicRequirement?.fields.map(f => ({
                      name: f.id,
                      label: f.label,
                      type: f.type,
                      required: f.required,
                      placeholder: f.placeholder,
                      options: f.options
                    })) || []}
                    onSubmit={async (values) => {
                      if (dynamicRequirement) {
                        const formattedResponse = formatRequirementResponse(dynamicRequirement.fields, values);
                        await sendMessage(sessionId, formattedResponse);
                      }
                    }}
                  />
                </div>
              ) : isEC2ProvisioningPrompt ? (
                /* EC2 form only — show only the missing fields */
                (() => {
                  const vpcMatch = message.content.match(/`(vpc-[0-9a-f]{8,17})`/i);
                  const subnetMatch = message.content.match(/`(subnet-[0-9a-f]{8,17})`/i);
                  const defaultVpc = vpcMatch ? vpcMatch[1] : '';
                  const defaultSubnet = subnetMatch ? subnetMatch[1] : '';
                  return (
                    <div className="my-4">
                      <EC2ProvisioningForm
                        onSubmit={handleEC2Submit}
                        defaultVpc={defaultVpc}
                        defaultSubnet={defaultSubnet}
                        requiredFields={missingEC2Fields}
                      />
                    </div>
                  );
                })()
              ) : (
                <MarkdownRenderer content={message.content} />
              )}
              
              {/* RAG Sources */}
              {message.ragSources && message.ragSources.length > 0 && (
                <RAGSources sources={message.ragSources} />
              )}
              
              {/* Streaming indicator */}
              {message.isStreaming && (
                <span className="inline-flex items-center gap-1.5 mt-2">
                  <span className="text-xs text-muted-foreground mr-1">Thinking</span>
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse"
                    style={{ animationDelay: "0ms" }}
                  />
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse"
                    style={{ animationDelay: "150ms" }}
                  />
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse"
                    style={{ animationDelay: "300ms" }}
                  />
                </span>
              )}
            </div>
          ) : (
            // User messages - simple text
            <p className="text-foreground leading-relaxed whitespace-pre-wrap">
              {message.content}
            </p>
          )}
        </div>

        {/* Feedback for agent messages */}
        {isAgent && !message.isStreaming && (
          <div className="flex items-center gap-2 pt-1 pl-1">
            <MessageFeedback
              sessionId={sessionId}
              messageId={message.id}
              currentFeedback={message.feedback}
              currentComment={message.feedbackComment}
              currentSensitive={message.feedbackSensitive}
            />
          </div>
        )}
      </div>
    </div>
  )
}
