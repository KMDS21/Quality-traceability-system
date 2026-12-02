import { cn } from "@/lib/utils"

interface PulseDotProps {
  className?: string
  size?: string
}

export function PulseDot({ className, size = "size-2.5" }: PulseDotProps) {
  return (
    <span className={cn("relative flex shrink-0", size, className)} aria-hidden>
      <span className="absolute inline-flex size-full rounded-full bg-current opacity-60 motion-safe:animate-ping" />
      <span className="relative inline-flex size-full rounded-full bg-current" />
    </span>
  )
}
