import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

function searchable(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/** `text` contém `query`, sem diferenciar maiúsculas nem acentos. */
export function matchesSearch(text: string, query: string): boolean {
  return searchable(text).includes(searchable(query))
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
