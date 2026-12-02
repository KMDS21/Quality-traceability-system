import { Check, X } from "lucide-react"
import type { ProcessStage } from "@/api/types"
import { cn } from "@/lib/utils"

export type StageResult = "pass" | "fail"

interface StageTimelineProps {
  stages: ProcessStage[]
  results: Record<number, StageResult>
  currentStageId?: number
  /**
   * Plain mode keeps the colour coding (green pass, red fail) but drops the
   * Passed/Failed/Pending words and the ✓/✕ markers, so only the current stage
   * shows the animated in-progress state.
   */
  plain?: boolean
  className?: string
}

export function StageTimeline({
  stages,
  results,
  currentStageId,
  plain = false,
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
                isCurrent && (plain ? "border-blue-600 text-blue-600" : "border-primary text-primary"),
                !isDone && !isFailed && !isCurrent && "border-muted-foreground/30 text-muted-foreground"
              )}
            >
              {isCurrent && (
                <>
                  <span
                    className={cn(
                      "absolute inset-0 rounded-full motion-safe:animate-ping",
                      plain ? "bg-blue-500/25" : "bg-primary/25"
                    )}
                  />
                  <span
                    className={cn(
                      "absolute inset-0 rounded-full ring-4",
                      plain ? "ring-blue-500/15" : "ring-primary/15"
                    )}
                  />
                </>
              )}
              {isDone ? (
                plain ? (
                  <span className="relative size-2.5 rounded-full bg-white" />
                ) : (
                  <Check className="relative size-4" />
                )
              ) : isFailed ? (
                plain ? (
                  <span className="relative size-2.5 rounded-full bg-white" />
                ) : (
                  <X className="relative size-4" />
                )
              ) : isCurrent ? (
                <span
                  className={cn(
                    "relative size-2.5 rounded-full motion-safe:animate-pulse",
                    plain ? "bg-blue-500" : "bg-primary"
                  )}
                />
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
            {!plain && (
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
            )}
          </li>
        )
      })}
    </ol>
  )
}