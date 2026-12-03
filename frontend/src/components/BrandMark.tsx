import logo from "@/assets/Quality Tracking System logo.svg"
import { cn } from "@/lib/utils"

/** The QTS shield mark. Kept on a light tile so it reads on dark surfaces. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-1 ring-1 ring-black/5 dark:ring-white/15",
        className
      )}
    >
      <img src={logo} alt="QTS" className="size-full object-contain" />
    </span>
  )
}
