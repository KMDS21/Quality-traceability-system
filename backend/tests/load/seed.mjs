#!/usr/bin/env node
/**
 * Generates load-test data through the public API (never touches the database
 * directly). It only runs against a non-production API and refuses to start
 * without an explicit confirmation flag:
 *
 *   LOAD_SEED_CONFIRM=yes API_URL=http://localhost:4000 npm run test:load:seed
 *
 * Env:
 *   LOAD_SECTIONS   how many sections to add (default 100)
 *   LOAD_DIES       dies per section, 1-50 (default 5)
 *   LOAD_CONCURRENCY parallel writes (default 5)
 */
const base = (process.env.API_URL || "http://localhost:4000").replace(/\/$/, "")
const email = process.env.LOAD_EMAIL || "admin@dtqs.com"
const password = process.env.LOAD_PASSWORD || "admin@123"
const sections = Number(process.env.LOAD_SECTIONS || 100)
const dies = Math.max(1, Math.min(50, Number(process.env.LOAD_DIES || 5)))
const concurrency = Math.max(1, Number(process.env.LOAD_CONCURRENCY || 5))

async function call(path, options = {}) {
  const res = await fetch(`${base}${path}`, options)
  const body = await res.json().catch(() => null)
  if (!res.ok) {
    throw new Error(`${options.method || "GET"} ${path} -> ${res.status} ${JSON.stringify(body)}`)
  }
  return body
}

async function main() {
  if (process.env.LOAD_SEED_CONFIRM !== "yes") {
    console.error("Refusing to write data. Set LOAD_SEED_CONFIRM=yes to continue.")
    process.exit(1)
  }

  const login = await call("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  })
  const headers = {
    Authorization: `Bearer ${login.data.token}`,
    "Content-Type": "application/json",
  }

  const options = (await call("/api/jobs/options", { headers })).data
  const template = options.templates[0]
  if (!template) throw new Error("No process template configured; create one first.")

  const plate = options.plateTypes.find(
    (row) => Number(row.id) === Number(template.plateTypeId)
  )
  const plant = options.plants[0]
  const batch = options.batches[0]
  if (!plate || !plant || !batch) throw new Error("Missing plant, plate type or raw material.")

  let created = 0
  let failed = 0
  const runId = Date.now().toString(36).toUpperCase()

  async function createSection(index) {
    try {
      await call("/api/sections", {
        method: "POST",
        headers,
        body: JSON.stringify({
          referenceNo: `LOAD-${runId}-${index}`,
          sectionNo: "S-01",
          dieTypeId: plate.dieTypeId,
          plateTypeId: plate.id,
          complexity: plate.hasComplexity ? template.complexity : undefined,
          plantId: plant.id,
          materialBatchId: batch.id,
          dieCount: dies,
          rackNo: `R-${index}`,
          notes: "Load test data",
        }),
      })
      created += 1
    } catch (error) {
      failed += 1
      if (failed <= 3) console.error(String(error.message || error))
    }
    if ((created + failed) % 20 === 0) {
      console.log(`  ${created + failed}/${sections} sections`)
    }
  }

  console.log(
    `Seeding ${sections} sections x ${dies} dies via ${base} (${concurrency} at a time)`
  )
  let next = 0
  const workers = Array.from({ length: concurrency }, async () => {
    while (next < sections) {
      const index = next
      next += 1
      await createSection(index)
    }
  })
  await Promise.all(workers)

  console.log(`Done: ${created} sections, ~${created * dies} jobs, ${failed} failures.`)
  if (failed) process.exit(1)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
