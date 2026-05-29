"use client"

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react'
import { apiClient } from '@/lib/api-client'

interface ApprovalPanelProps {
  approvalId: string
  step: number
  action: string
  name: string
  prompt: string
  timeoutSeconds: number
  context?: Record<string, any>
  onApprove?: () => void
  onReject?: () => void
}

export function ApprovalPanel({
  approvalId,
  step,
  action,
  name,
  prompt,
  timeoutSeconds,
  context,
  onApprove,
  onReject,
}: ApprovalPanelProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending')
  const [currentApprovalId, setCurrentApprovalId] = useState(approvalId)

  // Reset state when approval ID changes (new approval arrived)
  if (currentApprovalId !== approvalId) {
    setCurrentApprovalId(approvalId)
    setStatus('pending')
    setError(null)
    setIsSubmitting(false)
  }

  const handleApprove = async () => {
    setIsSubmitting(true)
    setError(null)

    try {
      await apiClient.respondToApproval({
        approval_id: approvalId,
        approved: true,
      })
      
      setStatus('approved')
      onApprove?.()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReject = async () => {
    setIsSubmitting(true)
    setError(null)

    try {
      await apiClient.respondToApproval({
        approval_id: approvalId,
        approved: false,
      })
      
      setStatus('rejected')
      onReject?.()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (status === 'approved') {
    return (
      <Alert className="border-green-500 bg-green-50 dark:bg-green-950">
        <CheckCircle2 className="h-4 w-4 text-green-600" />
        <AlertDescription className="text-green-800 dark:text-green-200">
          ✅ Approval granted. Workflow continuing...
        </AlertDescription>
      </Alert>
    )
  }

  if (status === 'rejected') {
    // Different messages based on approval type
    const isWorkflowStopping = action.includes('commit') || action.includes('merge') || action.includes('provision')
    
    return (
      <Alert className={isWorkflowStopping ? "border-red-500 bg-red-50 dark:bg-red-950" : "border-orange-500 bg-orange-50 dark:bg-orange-950"}>
        <XCircle className={`h-4 w-4 ${isWorkflowStopping ? 'text-red-600' : 'text-orange-600'}`} />
        <AlertDescription className={isWorkflowStopping ? "text-red-800 dark:text-red-200" : "text-orange-800 dark:text-orange-200"}>
          {isWorkflowStopping 
            ? 'Approval rejected. Workflow stopped.'
            : 'Approval rejected. Step skipped, workflow continuing...'}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Card className="border-orange-500 bg-orange-50 dark:bg-orange-950">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-600" />
            <CardTitle className="text-orange-900 dark:text-orange-100">
              Approval Required
            </CardTitle>
          </div>
          <Badge variant="outline" className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {timeoutSeconds}s timeout
          </Badge>
        </div>
        <CardDescription className="text-orange-800 dark:text-orange-200">
          Step {step}: {name}
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="rounded-md bg-white dark:bg-gray-900 p-4 border">
          <p className="text-sm font-medium mb-2">Action:</p>
          <code className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded">
            {action}
          </code>
        </div>

        <div className="rounded-md bg-white dark:bg-gray-900 p-4 border">
          <p className="text-sm font-medium mb-2">Prompt:</p>
          <p className="text-sm">{prompt}</p>
        </div>

        {context && Object.keys(context).length > 0 && (
          <div className="rounded-md bg-white dark:bg-gray-900 p-4 border">
            <p className="text-sm font-medium mb-2">Details:</p>
            <pre className="text-xs overflow-auto max-h-40">
              {JSON.stringify(context, null, 2)}
            </pre>
          </div>
        )}

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>

      <CardFooter className="flex gap-2 justify-end">
        <Button
          variant="outline"
          onClick={handleReject}
          disabled={isSubmitting}
          className="border-red-500 text-red-600 hover:bg-red-50"
        >
          <XCircle className="h-4 w-4 mr-2" />
          Reject
        </Button>
        <Button
          onClick={handleApprove}
          disabled={isSubmitting}
          className="bg-green-600 hover:bg-green-700"
        >
          <CheckCircle2 className="h-4 w-4 mr-2" />
          Approve
        </Button>
      </CardFooter>
    </Card>
  )
}
