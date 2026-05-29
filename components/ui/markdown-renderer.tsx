"use client"

import React, { memo } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/cjs/styles/prism'
import { cn } from '@/lib/utils'
import { CheckIcon, CopyIcon, TerminalIcon } from 'lucide-react'
import { Button } from './button'

interface MarkdownRendererProps {
  content: string
  className?: string
}

// Code block with copy button and syntax highlighting
const CodeBlock = memo(({ 
  language, 
  value 
}: { 
  language: string | undefined
  value: string 
}) => {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Detect language from common patterns if not specified
  const detectLanguage = (code: string, lang?: string): string => {
    if (lang) return lang
    if (code.includes('kubectl') || code.includes('docker')) return 'bash'
    if (code.includes('SELECT') || code.includes('FROM')) return 'sql'
    if (code.includes('esxcli')) return 'bash'
    if (code.includes('def ') || code.includes('import ')) return 'python'
    if (code.includes('function') || code.includes('const ')) return 'javascript'
    return 'text'
  }

  const detectedLang = detectLanguage(value, language)

  return (
    <div className="relative group my-4 rounded-lg overflow-hidden border border-border/50 bg-[#1e1e1e]">
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#2d2d2d] border-b border-border/30">
        <div className="flex items-center gap-2">
          <TerminalIcon className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs text-muted-foreground font-mono">
            {detectedLang}
          </span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleCopy}
          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
        >
          {copied ? (
            <>
              <CheckIcon className="h-3.5 w-3.5 mr-1 text-green-500" />
              Copied
            </>
          ) : (
            <>
              <CopyIcon className="h-3.5 w-3.5 mr-1" />
              Copy
            </>
          )}
        </Button>
      </div>
      {/* Code content */}
      <SyntaxHighlighter
        language={detectedLang}
        style={oneDark}
        customStyle={{
          margin: 0,
          padding: '1rem',
          background: 'transparent',
          fontSize: '0.8125rem',
          lineHeight: '1.5',
        }}
        codeTagProps={{
          style: {
            fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
          }
        }}
      >
        {value}
      </SyntaxHighlighter>
    </div>
  )
})
CodeBlock.displayName = 'CodeBlock'

// Inline code styling
const InlineCode = ({ children }: { children: React.ReactNode }) => (
  <code className="px-1.5 py-0.5 rounded-md bg-muted/80 text-primary font-mono text-[0.8125rem] border border-border/50">
    {children}
  </code>
)

export const MarkdownRenderer = memo(({ content, className }: MarkdownRendererProps) => {
  // Preprocess content to handle literal \n characters
  const processedContent = content
    .replace(/\\n/g, '\n')  // Convert literal \n to actual newlines
    .replace(/\\t/g, '  ')  // Convert literal \t to spaces
  
  return (
    <div className={cn('markdown-content', className)}>
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        // Headings with proper styling
        h1: ({ children }) => (
          <h1 className="text-xl font-bold mt-6 mb-3 text-foreground border-b border-border/50 pb-2">
            {children}
          </h1>
        ),
        h2: ({ children }) => (
          <h2 className="text-lg font-semibold mt-5 mb-2 text-foreground">
            {children}
          </h2>
        ),
        h3: ({ children }) => (
          <h3 className="text-base font-semibold mt-4 mb-2 text-foreground">
            {children}
          </h3>
        ),
        
        // Paragraphs
        p: ({ children }) => (
          <p className="mb-3 leading-relaxed text-foreground/90">
            {children}
          </p>
        ),
        
        // Strong/Bold - with accent color
        strong: ({ children }) => (
          <strong className="font-semibold text-foreground">
            {children}
          </strong>
        ),
        
        // Emphasis/Italic
        em: ({ children }) => (
          <em className="italic text-foreground/80">
            {children}
          </em>
        ),
        
        // Links
        a: ({ href, children }) => (
          <a 
            href={href} 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-primary hover:text-primary/80 underline underline-offset-2"
          >
            {children}
          </a>
        ),
        
        // Lists
        ul: ({ children }) => (
          <ul className="list-disc list-outside ml-5 mb-3 space-y-1.5 marker:text-primary/70">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="list-decimal list-outside ml-5 mb-3 space-y-1.5 marker:text-primary/70">
            {children}
          </ol>
        ),
        li: ({ children }) => (
          <li className="text-foreground/90 leading-relaxed pl-1">
            {children}
          </li>
        ),
        
        // Blockquotes - styled like alerts
        blockquote: ({ children }) => (
          <blockquote className="border-l-4 border-primary/50 bg-primary/5 pl-4 py-2 my-3 rounded-r-md italic text-foreground/80">
            {children}
          </blockquote>
        ),
        
        // Horizontal rule
        hr: () => (
          <hr className="my-4 border-border/50" />
        ),
        
        // Tables - styled for data display
        table: ({ children }) => (
          <div className="my-4 overflow-x-auto rounded-lg border border-border/50">
            <table className="w-full text-sm">
              {children}
            </table>
          </div>
        ),
        thead: ({ children }) => (
          <thead className="bg-muted/50 border-b border-border/50">
            {children}
          </thead>
        ),
        tbody: ({ children }) => (
          <tbody className="divide-y divide-border/30">
            {children}
          </tbody>
        ),
        tr: ({ children }) => (
          <tr className="hover:bg-muted/30 transition-colors">
            {children}
          </tr>
        ),
        th: ({ children }) => (
          <th className="px-4 py-2.5 text-left font-semibold text-foreground">
            {children}
          </th>
        ),
        td: ({ children }) => (
          <td className="px-4 py-2.5 text-foreground/90">
            {children}
          </td>
        ),
        
        // Code blocks
        code: ({ className, children, ...props }) => {
          const match = /language-(\w+)/.exec(className || '')
          const isInline = !match && !String(children).includes('\n')
          
          if (isInline) {
            return <InlineCode>{children}</InlineCode>
          }
          
          return (
            <CodeBlock
              language={match?.[1]}
              value={String(children).replace(/\n$/, '')}
            />
          )
        },
        
        // Pre tag (wrapper for code blocks)
        pre: ({ children }) => (
          <>{children}</>
        ),
      }}
    >
      {processedContent}
    </ReactMarkdown>
    </div>
  )
})
MarkdownRenderer.displayName = 'MarkdownRenderer'

export default MarkdownRenderer
