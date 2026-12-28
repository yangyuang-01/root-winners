// shadcn/ui utils, MIT - cn() joins class names and lets a later Tailwind class override an earlier one.
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
