import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Mask sensitive information in strings
 */
export function maskSecrets(text: string): string {
  // Mask common secret patterns
  return text
    .replace(/password[=:]\s*\S+/gi, "password=***")
    .replace(/token[=:]\s*\S+/gi, "token=***")
    .replace(/api[_-]?key[=:]\s*\S+/gi, "api_key=***")
    .replace(/secret[=:]\s*\S+/gi, "secret=***")
    .replace(/Bearer\s+\S+/gi, "Bearer ***")
}

/**
 * Check if text contains potential secrets
 */
export function containsSecrets(text: string): boolean {
  const secretPatterns = [
    /password[=:]/i,
    /token[=:]/i,
    /api[_-]?key[=:]/i,
    /secret[=:]/i,
    /Bearer\s+/i,
  ]
  return secretPatterns.some((pattern) => pattern.test(text))
}

/**
 * Format bytes to human readable string
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return "0 Bytes"

  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"]

  const i = Math.floor(Math.log(bytes) / Math.log(k))

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i]
}

/**
 * Truncate string with ellipsis
 */
export function truncate(str: string, length: number): string {
  if (str.length <= length) return str
  return str.slice(0, length) + "..."
}
