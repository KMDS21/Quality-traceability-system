import { Navigate, Route, Routes } from "react-router-dom"
import { Toaster } from "@/components/ui/sonner"
import { AppShell } from "@/components/layout/AppShell"
import { ProtectedRoute, RequireRole } from "@/routes/ProtectedRoute"
import { LoginPage } from "@/pages/LoginPage"
import { DashboardPage } from "@/pages/DashboardPage"
import { SectionsPage } from "@/pages/SectionsPage"
import { SectionDetailPage } from "@/pages/SectionDetailPage"
import { JobsPage } from "@/pages/JobsPage"
import { JobDetailPage } from "@/pages/JobDetailPage"
import { TracePage } from "@/pages/TracePage"
import { ReportsPage } from "@/pages/ReportsPage"
import { ImportedDiesPage } from "@/pages/ImportedDiesPage"
import { AuditPage } from "@/pages/AuditPage"
import { ResourcePage } from "@/pages/admin/ResourcePage"
import { ProcessTemplatesPage } from "@/pages/admin/ProcessTemplatesPage"
import { resourceConfigs } from "@/pages/admin/resourceConfigs"

function AdminResource({ configKey }: { configKey: keyof typeof resourceConfigs }) {
  return (
    <RequireRole role="admin">
      <ResourcePage config={resourceConfigs[configKey]} />
    </RequireRole>
  )
}

export function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="sections" element={<SectionsPage />} />
          <Route path="sections/:id" element={<SectionDetailPage />} />
          <Route path="jobs" element={<JobsPage />} />
          <Route path="jobs/:id" element={<JobDetailPage />} />
          <Route path="trace" element={<TracePage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="imported-dies" element={<ImportedDiesPage />} />

          <Route path="admin/suppliers" element={<AdminResource configKey="suppliers" />} />
          <Route path="admin/plants" element={<AdminResource configKey="plants" />} />
          <Route
            path="admin/workstations"
            element={<AdminResource configKey="workstations" />}
          />
          <Route path="admin/batches" element={<AdminResource configKey="batches" />} />
          <Route path="admin/stages" element={<AdminResource configKey="stages" />} />
          <Route path="admin/die-types" element={<AdminResource configKey="dieTypes" />} />
          <Route path="admin/plate-types" element={<AdminResource configKey="plateTypes" />} />
          <Route
            path="admin/process-templates"
            element={
              <RequireRole role="admin">
                <ProcessTemplatesPage />
              </RequireRole>
            }
          />
          <Route
            path="admin/fail-reasons"
            element={<AdminResource configKey="failReasons" />}
          />
          <Route path="admin/users" element={<AdminResource configKey="users" />} />
          <Route
            path="admin/audit"
            element={
              <RequireRole role="admin">
                <AuditPage />
              </RequireRole>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <Toaster richColors position="top-right" />
    </>
  )
}

export default App
