import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getPosterUrl(pathOrUrl?: string | null, size: string = "w500"): string | null {
  if (!pathOrUrl) return null
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl.replace(/\/t\/p\/w\d+\//, `/t/p/${size}/`)
  }
  const normalizedPath = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`
  return `https://image.tmdb.org/t/p/${size}${normalizedPath}`
}
