import { useCallback, useEffect, useMemo, useState } from "react"
import { apiError } from "@/api/client"
import { processTemplatesApi, resourcesApi } from "@/api/endpoints"
import type { Complexity, PlateType, ProcessStage, ProcessTemplate } from "@/api/types"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { DataTable } from "@/components/ui/data-table"
import { formatHours } from "@/lib/format"
import { ArrowDown, ArrowUp, Download, Loader2, Plus, Trash2, X } from "lucide-react"
import { toast } from "sonner"

interface StageRow {
  stageId: string
  plannedHours: string
}

const COMPLEXITIES: { value: Exclude<Complexity, "none">; label: string }[] = [
  { value: "simple", label: "Simple" },
  { value: "medium", label: "Medium" },
  { value: "complex", label: "Complex" },
]

function savedRows(template: ProcessTemplate | undefined): StageRow[] {
  if (!template) return []
  return [...template.stages]
    .sort((a, b) => a.orderNo - b.orderNo)
    .map((row) => ({
      stageId: String(row.stageId),
      plannedHours: String(Number(row.plannedHours)),
    }))
}

function totalHours(rows: StageRow[]): number {
  return rows.reduce((sum, row) => sum + (Number(row.plannedHours) || 0), 0)
}

function templateLabel(template: ProcessTemplate): string {
  const plate = template.plateType
  const die = plate?.dieType?.name
  const complexity =
    template.complexity === "none"
      ? null
      : template.complexity.charAt(0).toUpperCase() + template.complexity.slice(1)
  return [die, plate?.name, complexity].filter(Boolean).join(" / ")
}

function TemplateEditor({
  plate,
  complexity,
  existing,
  stages,
  onSaved,
}: {
  plate: PlateType
  complexity: Complexity
  existing: ProcessTemplate | undefined
  stages: ProcessStage[]
  onSaved: (template: ProcessTemplate) => void
}) {
  const [rows, setRows] = useState<StageRow[]>(() => savedRows(existing))
  const [saving, setSaving] = useState(false)

  const stageById = useMemo(() => new Map(stages.map((stage) => [stage.id, stage])), [stages])
  const usedStageIds = new Set(rows.map((row) => row.stageId))
  const availableStages = stages.filter((stage) => !usedStageIds.has(String(stage.id)))

  const addStage = (stageId: string) => {
    setRows((current) => [...current, { stageId, plannedHours: "1" }])
  }

  const updateRow = (index: number, patch: Partial<StageRow>) => {
    setRows((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row))
    )
  }

  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= rows.length) return
    setRows((current) => {
      const next = [...current]
      ;[next[index], next[target]] = [next[target]!, next[index]!]
      return next
    })
  }

  const save = async () => {
    if (rows.length === 0) {
      toast.error("Add at least one stage")
      return
    }
    const invalid = rows.find((row) => !row.stageId || !(Number(row.plannedHours) > 0))
    if (invalid) {
      toast.error("Every stage needs a planned time above zero")
      return
    }

    setSaving(true)
    try {
      const saved = await processTemplatesApi.save({
        plateTypeId: plate.id,
        complexity,
        stages: rows.map((row) => ({
          stageId: Number(row.stageId),
          plannedHours: Number(row.plannedHours),
        })),
      })
      toast.success("Process template saved")
      onSaved(saved)
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <p className="text-sm font-semibold">
            Stages
            {existing ? (
              <Badge variant="secondary" className="ml-2">
                Saved
              </Badge>
            ) : (
              <Badge variant="outline" className="ml-2">
                New
              </Badge>
            )}
          </p>
          <span className="text-xs text-muted-foreground">
            Total planned {formatHours(totalHours(rows))}
          </span>
        </div>

        {rows.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
            No template yet. Add the stages in the order the plate is made.
          </p>
        ) : (
          <div className="rounded-md border">
            {rows.map((row, index) => {
              const stage = stageById.get(Number(row.stageId))
              return (
                <div
                  key={`${row.stageId}-${index}`}
                  className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5 last:border-b-0"
                >
                  <span className="w-6 text-xs text-muted-foreground">{index + 1}.</span>
                  <div className="min-w-0 basis-full flex-1 sm:basis-0">
                    <p className="text-sm font-medium">
                      {stage?.name ?? `Stage ${row.stageId}`}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {stage?.workstation?.name ?? "No workstation"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min="0.25"
                      step="0.25"
                      className="w-24"
                      value={row.plannedHours}
                      onChange={(event) =>
                        updateRow(index, { plannedHours: event.target.value })
                      }
                    />
                    <span className="w-16 text-xs text-muted-foreground">
                      {formatHours(row.plannedHours)}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={index === 0}
                    onClick={() => moveRow(index, -1)}
                    aria-label="Move up"
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={index === rows.length - 1}
                    onClick={() => moveRow(index, 1)}
                    aria-label="Move down"
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      setRows((current) =>
                        current.filter((_, rowIndex) => rowIndex !== index)
                      )
                    }
                    aria-label="Remove"
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              )
            })}
          </div>
        )}

        <Select
          value=""
          onValueChange={addStage}
          disabled={availableStages.length === 0}
        >
          <SelectTrigger className="w-full sm:w-72">
            <span className="flex items-center gap-2 text-sm">
              <Plus className="size-4" />
              {availableStages.length === 0 ? "All stages added" : "Add stage"}
            </span>
          </SelectTrigger>
          <SelectContent position="popper" align="start" className="max-h-80">
            {availableStages.map((stage) => (
              <SelectItem key={stage.id} value={String(stage.id)}>
                {stage.orderNo}. {stage.name}
                {stage.workstation ? ` · ${stage.workstation.name}` : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Hours are per plate. Enter decimals: 1.5 = 1h 30m.
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setRows(savedRows(existing))}
            disabled={!existing}
          >
            Reset
          </Button>
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? "Saving..." : "Save template"}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function ProcessTemplatesPage() {
  const [plateTypes, setPlateTypes] = useState<PlateType[]>([])
  const [stages, setStages] = useState<ProcessStage[]>([])
  const [templates, setTemplates] = useState<ProcessTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [dieTypeId, setDieTypeId] = useState("")
  const [plateTypeId, setPlateTypeId] = useState("")
  const [complexity, setComplexity] = useState<Complexity>("none")
  const [deleting, setDeleting] = useState<ProcessTemplate | null>(null)
  const [removing, setRemoving] = useState(false)
  const [exporting, setExporting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [plates, catalog, saved] = await Promise.all([
        resourcesApi.plateTypes(),
        resourcesApi.stages(),
        processTemplatesApi.list(),
      ])
      setPlateTypes(plates)
      setStages(catalog)
      setTemplates(saved)
    } catch (caught) {
      setError(apiError(caught))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const dieTypes = useMemo(() => {
    const map = new Map<number, { id: number; name: string }>()
    plateTypes.forEach((plate) => {
      if (plate.dieType) map.set(plate.dieType.id, plate.dieType)
    })
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [plateTypes])

  const platesForDie = useMemo(
    () => plateTypes.filter((plate) => String(plate.dieTypeId) === dieTypeId),
    [plateTypes, dieTypeId]
  )

  const selectedPlate = useMemo(
    () => plateTypes.find((plate) => String(plate.id) === plateTypeId),
    [plateTypes, plateTypeId]
  )

  const existing = useMemo(
    () =>
      templates.find(
        (template) =>
          String(template.plateTypeId) === plateTypeId &&
          template.complexity === complexity
      ),
    [templates, plateTypeId, complexity]
  )

  const changeDieType = (value: string) => {
    setDieTypeId(value)
    setPlateTypeId("")
    setComplexity("none")
  }

  const changePlateType = (value: string) => {
    setPlateTypeId(value)
    const plate = plateTypes.find((item) => String(item.id) === value)
    setComplexity(plate?.hasComplexity ? "simple" : "none")
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setRemoving(true)
    try {
      await processTemplatesApi.remove(deleting.id)
      toast.success("Process template deleted")
      setDeleting(null)
      await load()
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setRemoving(false)
    }
  }

  const handleSaved = useCallback((saved: ProcessTemplate) => {
    setTemplates((current) => {
      const index = current.findIndex((template) => template.id === saved.id)
      if (index === -1) return [...current, saved]
      const next = [...current]
      next[index] = saved
      return next
    })
  }, [])

  const openTemplate = (template: ProcessTemplate) => {
    setDieTypeId(String(template.plateType?.dieTypeId ?? ""))
    setPlateTypeId(String(template.plateTypeId))
    setComplexity(template.complexity)
    requestAnimationFrame(() => {
      document
        .getElementById("template-editor")
        ?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }

  const handleExport = async () => {
    if (templates.length === 0) return
    setExporting(true)
    try {
      const { downloadProcessTemplatesReport } = await import(
        "@/lib/pdf/processTemplatesReport"
      )
      downloadProcessTemplatesReport(templates)
      toast.success("PDF downloaded")
    } catch {
      toast.error("Could not create the PDF")
    } finally {
      setExporting(false)
    }
  }

  const missingSetup = plateTypes.length === 0 || stages.length === 0
  const editorReady =
    selectedPlate && (!selectedPlate.hasComplexity || complexity !== "none")

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Process templates</h1>
        <p className="text-sm text-muted-foreground">
          The standard stage order and hours for each plate. Every new job copies its template.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {missingSetup && (
        <Alert>
          <AlertDescription>
            Add plate types and process stages first (Admin → Plate types, Stages).
          </AlertDescription>
        </Alert>
      )}

      <Card id="template-editor" className="scroll-mt-4">
        <CardHeader>
          <CardTitle className="text-base">Template editor</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {loading ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label>Die type</Label>
                  <Select value={dieTypeId} onValueChange={changeDieType}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {dieTypes.map((item) => (
                        <SelectItem key={item.id} value={String(item.id)}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Plate type</Label>
                  <Select
                    value={plateTypeId}
                    onValueChange={changePlateType}
                    disabled={!dieTypeId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={dieTypeId ? "Select" : "Choose a die type"} />
                    </SelectTrigger>
                    <SelectContent>
                      {platesForDie.map((plate) => (
                        <SelectItem key={plate.id} value={String(plate.id)}>
                          {plate.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Complexity</Label>
                  {selectedPlate?.hasComplexity ? (
                    <Select
                      value={complexity === "none" ? "" : complexity}
                      onValueChange={(value) => setComplexity(value as Complexity)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {COMPLEXITIES.map((item) => (
                          <SelectItem key={item.value} value={item.value}>
                            {item.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input value="Single process" disabled />
                  )}
                </div>
              </div>

              {editorReady ? (
                <TemplateEditor
                  key={`${plateTypeId}:${complexity}`}
                  plate={selectedPlate}
                  complexity={complexity}
                  existing={existing}
                  stages={stages}
                  onSaved={handleSaved}
                />
              ) : (
                <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                  {plateTypeId
                    ? "Choose Simple, Medium or Complex to edit this plate's template."
                    : "Choose a die type and plate type to start."}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">Saved templates</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={exporting || templates.length === 0}
          >
            {exporting ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Download className="mr-2 size-4" />
            )}
            {exporting ? "Creating..." : "Download PDF"}
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-10 w-full" />
              ))}
            </div>
          ) : templates.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No templates yet.
            </p>
          ) : (
            <DataTable
              rows={templates}
              rowKey={(template) => template.id}
              columns={[
                {
                  key: "template",
                  header: "Die / plate / complexity",
                  title: true,
                  cell: (template) => templateLabel(template),
                },
                {
                  key: "stages",
                  header: "Stages",
                  cell: (template) => template.stages.length,
                },
                {
                  key: "hours",
                  header: "Planned total",
                  cell: (template) =>
                    formatHours(
                      template.stages.reduce(
                        (sum, row) => sum + (Number(row.plannedHours) || 0),
                        0
                      )
                    ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  actions: true,
                  headClassName: "text-right",
                  className: "text-right",
                  cell: (template) => (
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openTemplate(template)}
                      >
                        Open
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setDeleting(template)}
                        aria-label="Delete"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ),
                },
              ]}
            />
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !removing) setDeleting(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete the {deleting ? templateLabel(deleting) : ""} template?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Jobs already created keep their stages and hours. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={removing}
              onClick={(event) => {
                event.preventDefault()
                confirmDelete()
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {removing ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
