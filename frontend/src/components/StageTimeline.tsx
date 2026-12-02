import { Check, X } from "lucide-react"
import type { ProcessStage } from "@/api/types"
import { cn } from "@/lib/utils"

export type StageResult = "pass" | "fail"

interface StageTimelineProps {
  stages: ProcessStage[]
  results: Record<number, StageResult>
  currentStageId?: number
  className?: string
}

export function StageTimeline({
  stages,
  results,
  currentStageId,
  className,
}: StageTimelineProps) {
  if (stages.length === 0) return null

  return (
    <ol className={cn("flex w-full items-start overflow-x-auto pb-1", className)}>
      {stages.map((stage, index) => {
        const result = results[stage.id]
        const isDone = result === "pass"
        const isFailed = result === "fail"
        const isCurrent = !result && stage.id === currentStageId
        const previousResult = index > 0 ? results[stages[index - 1]!.id] : undefined

        return (
          <li
            key={stage.id}
            aria-current={isCurrent ? "step" : undefined}
            className="relative flex min-w-[6.5rem] flex-1 flex-col items-center gap-2 px-1 text-center"
          >
            {index > 0 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-4 left-0 h-0.5 w-1/2 -translate-y-1/2",
                  previousResult ? "bg-emerald-500 dark:bg-emerald-400" : "bg-border"
                )}
              />
            )}
            {index < stages.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-4 right-0 h-0.5 w-1/2 -translate-y-1/2",
                  isDone || isFailed ? "bg-emerald-500 dark:bg-emerald-400" : "bg-border"
                )}
              />
            )}

            <span
              className={cn(
                "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2 bg-background transition-colors",
                isDone && "border-emerald-600 bg-emerald-600 text-white",
                isFailed && "border-red-600 bg-red-600 text-white",
                isCurrent && "border-primary text-primary",
                !isDone && !isFailed && !isCurrent && "border-muted-foreground/30 text-muted-foreground"
              )}
            >
              {isCurrent && (
                <>
                  <span className="absolute inset-0 rounded-full bg-primary/25 motion-safe:animate-ping" />
                  <span className="absolute inset-0 rounded-full ring-4 ring-primary/15" />
                </>
              )}
              {isDone ? (
                <Check className="relative size-4" />
              ) : isFailed ? (
                <X className="relative size-4" />
              ) : isCurrent ? (
                <span className="relative size-2.5 rounded-full bg-primary motion-safe:animate-pulse" />
              ) : (
                <span className="size-2 rounded-full bg-muted-foreground/40" />
              )}
            </span>

            <span
              className={cn(
                "max-w-full truncate text-xs font-medium",
                isCurrent ? "text-foreground" : "text-muted-foreground"
              )}
              title={stage.name}
            >
              {stage.name}
            </span>
            {stage.workstation?.name && (
              <span
                className="max-w-full truncate text-[10px] text-muted-foreground"
                title={stage.workstation.location ?? undefined}
              >
                {stage.workstation.name}
              </span>
            )}
            <span
              className={cn(
                "text-[10px] tracking-wide uppercase",
                isCurrent && "font-semibold text-primary",
                isDone && "text-emerald-700 dark:text-emerald-400",
                isFailed && "font-semibold text-red-700 dark:text-red-400",
                !isDone && !isFailed && !isCurrent && "text-muted-foreground/70"
              )}
            >
              {isCurrent ? "In progress" : isDone ? "Passed" : isFailed ? "Failed" : "Pending"}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
