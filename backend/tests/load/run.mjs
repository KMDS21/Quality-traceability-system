#!/usr/bin/env node
/**
 * Dependency-free load test for a running DTQS API.
 *
 *   API_URL=http://localhost:4000 npm run test:load
 *
 * Env:
 *   API_URL            default http://localhost:4000
 *   LOAD_EMAIL         default admin@dtqs.com
 *   LOAD_PASSWORD      default admin@123
 *   LOAD_DURATION      seconds, default 20
 *   LOAD_CONCURRENCY   parallel workers, default 20
 *
 * Thresholds (exit code 1 when breached):
 *   read p95 < 300 ms, report p95 < 800 ms, error rate < 0.5%.
 */
import { performance } from "node:perf_hooks"

const base = (process.env.API_URL || "http://localhost:4000").replace(/\/$/, "")
const email = process.env.LOAD_EMAIL || "admin@dtqs.com"
const password = process.env.LOAD_PASSWORD || "admin@123"
const durationMs = Number(process.env.LOAD_DURATION || 20) * 1000
const concurrency = Number(process.env.LOAD_CONCURRENCY || 20)

async function call(path, options = {}) {
  const started = performance.now()
  const res = await fetch(`${base}${path}`, options)
  const ms = performance.now() - started
  return { status: res.status, ms, body: res.status < 400 ? await res.json().catch(() => null) : null }
}

function auth(token) {
  return { headers: { Authorization: `Bearer ${token}` } }
}

async function login() {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) throw new Error(`Login failed with ${res.status}`)
  const body = await res.json()
  return body.data.token
}

function percentile(values, p) {
  if (!values.length) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return Math.round(sorted[index] * 10) / 10
}

async function main() {
  const token = await login()
  const headers = auth(token)
  const jobs = await call("/api/jobs?limit=1", headers)
  const sections = await call("/api/sections?limit=1", headers)
  const batches = await call("/api/batches?limit=1", headers)

  const jobId = jobs.body?.data?.[0]?.id
  const sectionId = sections.body?.data?.[0]?.id
  const batchId = batches.body?.data?.[0]?.id

  const scenarios = [
    { kind: "read", weight: 8, path: "/api/jobs?limit=20" },
    { kind: "read", weight: 4, path: "/api/jobs?status=in_progress&limit=20" },
    { kind: "read", weight: 3, path: "/api/jobs?search=REF&limit=20" },
    { kind: "read", weight: 3, path: "/api/sections?limit=20" },
    { kind: "read", weight: 2, path: "/api/reports/dashboard" },
    { kind: "read", weight: 2, path: "/api/audit-logs?limit=20" },
  ]
  if (jobId) scenarios.push({ kind: "read", weight: 3, path: `/api/jobs/${jobId}` })
  if (batchId) scenarios.push({ kind: "read", weight: 2, path: `/api/trace/batch/${batchId}` })
  scenarios.push({ kind: "report", weight: 3, path: "/api/reports/stage-failure" })
  scenarios.push({ kind: "report", weight: 2, path: "/api/reports/supplier-failure" })
  if (sectionId) {
    scenarios.push({ kind: "report", weight: 2, path: `/api/sections/${sectionId}/report` })
  }

  const totalWeight = scenarios.reduce((sum, scenario) => sum + scenario.weight, 0)
  const pick = () => {
    let roll = Math.random() * totalWeight
    for (const scenario of scenarios) {
      roll -= scenario.weight
      if (roll <= 0) return scenario
    }
    return scenarios[0]
  }

  console.log(
    `Load: ${base} · ${concurrency} workers · ${durationMs / 1000}s · ${
      scenarios.length
    } scenarios`
  )

  const samples = new Map()
  let errors = 0
  let requests = 0
  const deadline = Date.now() + durationMs

  async function worker() {
    while (Date.now() < deadline) {
      const scenario = pick()
      try {
        const { status, ms } = await call(scenario.path, headers)
        requests += 1
        if (status >= 400) errors += 1
        if (!samples.has(scenario.kind)) samples.set(scenario.kind, [])
        samples.get(scenario.kind).push(ms)
      } catch {
        requests += 1
        errors += 1
      }
    }
  }

  const started = Date.now()
  await Promise.all(Array.from({ length: concurrency }, () => worker()))
  const elapsed = (Date.now() - started) / 1000

  const summary = {}
  for (const [kind, values] of samples) {
    summary[kind] = {
      requests: values.length,
      p50: percentile(values, 50),
      p95: percentile(values, 95),
      p99: percentile(values, 99),
    }
  }

  console.table(summary)
  const errorRate = requests ? (errors / requests) * 100 : 0
  console.log(
    `${requests} requests in ${elapsed.toFixed(1)}s (${Math.round(
      requests / elapsed
    )} req/s), errors ${errorRate.toFixed(2)}%`
  )

  const failures = []
  if (summary.read && summary.read.p95 > 300) failures.push("read p95 > 300 ms")
  if (summary.report && summary.report.p95 > 800) failures.push("report p95 > 800 ms")
  if (errorRate > 0.5) failures.push("error rate > 0.5%")

  if (failures.length) {
    console.error(`Thresholds breached: ${failures.join(", ")}`)
    process.exit(1)
  }
  console.log("All thresholds met.")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
