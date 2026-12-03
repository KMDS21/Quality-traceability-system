import { useCallback, useEffect, useState } from "react"
import type { FormEvent } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { apiError } from "@/api/client"
import { sectionsApi } from "@/api/endpoints"
import type { Section } from "@/api/types"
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { DataTable } from "@/components/ui/data-table"
import { StatusBadge } from "@/components/StatusBadge"
import { formatDate, formatDateTime, titleCase } from "@/lib/format"
import { ArrowLeft, Download, Eye, Loader2, Plus, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"

export function SectionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [section, setSection] = useState<Section | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rackNo, setRackNo] = useState("")
  const [savingRack, setSavingRack] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [addCount, setAddCount] = useState("1")
  const [adding, setAdding] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const load = useCallback(() => {
    if (!id) return
    setLoading(true)
    setError(null)
    sectionsApi
      .get(id)
      .then((data) => {
        setSection(data)
        setRackNo(data.rackNo ?? "")
      })
      .catch((caught) => setError(apiError(caught)))
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const saveRack = async () => {
    if (!section) return
    setSavingRack(true)
    try {
      const updated = await sectionsApi.update(section.id, {
        rackNo: rackNo.trim() || null,
      })
      setSection(updated)
      setRackNo(updated.rackNo ?? "")
      toast.success("Rack number updated")
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setSavingRack(false)
    }
  }

  const addDies = async (event: FormEvent) => {
    event.preventDefault()
    if (!section) return
    setAdding(true)
    try {
      const updated = await sectionsApi.addDies(section.id, {
        count: Number(addCount),
      })
      setSection(updated)
      setAddOpen(false)
      setAddCount("1")
      toast.success(
        `${Number(addCount)} ${Number(addCount) === 1 ? "die" : "dies"} added to ${
          updated.sectionNo
        }`
      )
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setAdding(false)
    }
  }

  const exportPdf = async () => {
    if (!section) return
    setExporting(true)
    try {
      const payload = await sectionsApi.report(section.id)
      const { downloadSectionReport } = await import("@/lib/pdf/sectionReport")
      downloadSectionReport(payload.section, payload.jobs)
      toast.success("Section PDF downloaded")
    } catch (caught) {
      toast.error(apiError(caught))
    } finally {
      setExporting(false)
    }
  }

  const removeSection = async () => {
    if (!section) return
    setDeleting(true)
    try {
      const result = await sectionsApi.remove(section.id)
      toast.success(
        `Section deleted${result.deletedJobs ? ` with ${result.deletedJobs} dies` : ""}`
      )
      navigate("/sections", { replace: true })
    } catch (caught) {
      toast.error(apiError(caught))
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (error || !section) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{error ?? "Section not found"}</AlertDescription>
        </Alert>
        <Button variant="outline" asChild>
          <Link to="/sections">Back to sections</Link>
        </Button>
      </div>
    )
  }

  const title = `${section.reference?.referenceNo ?? "—"} / ${section.sectionNo}`

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {section.rackNo && <Badge variant="outline">Rack {section.rackNo}</Badge>}
          </div>
          <p className="text-sm text-muted-foreground">
            {section.dieType?.name}
            {section.plateType ? ` · ${section.plateType.name}` : ""}
            {section.complexity !== "none" ? ` · ${titleCase(section.complexity)}` : ""}
            {section.plant ? ` · ${section.plant.name}` : ""} · {section.progress.total}{" "}
            {section.progress.total === 1 ? "die" : "dies"}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <Button variant="outline" className="w-full sm:w-auto" asChild>
            <Link to="/sections">
              <ArrowLeft className="mr-2 size-4" />
              All sections
            </Link>
          </Button>
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={exportPdf}
            disabled={exporting}
          >
            {exporting ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <Download className="mr-2 size-4" />
            )}
            {exporting ? "Creating..." : "Download PDF"}
          </Button>
          <Button className="w-full sm:w-auto" onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add die
          </Button>
          <Button
            variant="outline"
            className="w-full text-destructive hover:text-destructive sm:w-auto"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="mr-2 size-4" />
            Delete section
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Rack</CardTitle>
            <CardDescription>Shared by every die in this section.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                className="min-w-0 flex-1"
                value={rackNo}
                onChange={(event) => setRackNo(event.target.value)}
                placeholder="R-12"
              />
              <Button
                variant="outline"
                onClick={saveRack}
                disabled={savingRack || rackNo.trim() === (section.rackNo ?? "")}
              >
                <Save className="mr-2 size-4" />
                {savingRack ? "Saving..." : "Save"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Changing the rack updates every die in this section and is recorded in the audit
              log.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Progress</CardTitle>
            <CardDescription>Across the dies in this section.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground uppercase">Total</p>
              <p className="font-semibold">{section.progress.total}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">In progress</p>
              <p className="font-semibold">{section.progress.inProgress}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Completed</p>
              <p className="font-semibold text-emerald-600">{section.progress.completed}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Failed</p>
              <p className="font-semibold text-red-600">{section.progress.failed}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Shared setup</CardTitle>
            <CardDescription>Fixed when the section was created.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div>
              <p className="text-xs text-muted-foreground uppercase">Raw material</p>
              <p className="font-medium">{section.batch?.materialType ?? "—"}</p>
              <p className="text-xs text-muted-foreground">
                {section.batch?.supplier?.name ?? ""}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Plant</p>
              <p className="font-medium">{section.plant?.name ?? "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground uppercase">Created</p>
              <p className="font-medium">{formatDateTime(section.createdAt)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dies</CardTitle>
          <CardDescription>
            Every die is a separate job with its own stages, hours and history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={section.dies}
            rowKey={(die) => die.id}
            columns={[
              {
                key: "die",
                header: "Die",
                title: true,
                cell: (die) => `D${die.dieNo}`,
              },
              {
                key: "job",
                header: "Job number",
                cell: (die) => (
                  <Link to={`/jobs/${die.id}`} className="hover:underline">
                    {die.jobNo}
                  </Link>
                ),
              },
              {
                key: "status",
                header: "Status",
                trailing: true,
                cell: (die) => <StatusBadge status={die.status} />,
              },
              {
                key: "stage",
                header: "Current stage",
                headClassName: "hidden lg:table-cell",
                className: "hidden lg:table-cell",
                cell: (die) => die.currentStage?.name ?? "—",
              },
              {
                key: "created",
                header: "Created",
                headClassName: "hidden sm:table-cell",
                className: "hidden text-sm text-muted-foreground sm:table-cell",
                cell: (die) => formatDate(die.createdAt),
              },
              {
                key: "actions",
                header: "Actions",
                actions: true,
                headClassName: "text-right",
                className: "text-right",
                cell: (die) => (
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/jobs/${die.id}`}>
                        <Eye className="size-4 md:mr-0" />
                        <span className="md:hidden">View</span>
                      </Link>
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </CardContent>
      </Card>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add dies to {section.sectionNo}</DialogTitle>
            <DialogDescription>
              New dies copy the same die type, plate, complexity, raw material and rack. They
              continue the die numbering.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={addDies} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="add-count">Number of dies</Label>
              <Input
                id="add-count"
                type="number"
                min="1"
                max="50"
                required
                value={addCount}
                onChange={(event) => setAddCount(event.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddOpen(false)}
                disabled={adding}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={adding || !(Number(addCount) > 0)}>
                {adding ? "Adding..." : "Add dies"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete section {title}?</AlertDialogTitle>
            <AlertDialogDescription>
              This also deletes all {section.progress.total}{" "}
              {section.progress.total === 1 ? "die job" : "die jobs"} in this section and their
              stage history. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault()
                removeSection()
              }}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleting ? "Deleting..." : "Delete section"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
