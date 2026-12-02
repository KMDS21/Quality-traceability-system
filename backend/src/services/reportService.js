const sequelize = require("../config/database")
const jobService = require("./jobService")

/**
 * Builds the optional job filters shared by the report queries.
 * Returns SQL fragments plus replacements so every value stays parameterised.
 */
function jobFilter(filters = {}, alias = "j") {
  const clauses = []
  const replacements = {}

  if (filters.from) {
    clauses.push(`${alias}.created_at >= :from`)
    replacements.from = filters.from
  }
  if (filters.to) {
    clauses.push(`${alias}.created_at < (:to::date + INTERVAL '1 day')`)
    replacements.to = filters.to
  }
  if (filters.plantId) {
    clauses.push(`${alias}.plant_id = :plantId`)
    replacements.plantId = filters.plantId
  }
  if (filters.dieTypeId) {
    clauses.push(`${alias}.die_type_id = :dieTypeId`)
    replacements.dieTypeId = filters.dieTypeId
  }

  return {
    sql: clauses.length ? `AND ${clauses.join(" AND ")}` : "",
    replacements,
  }
}

function withRates(rows) {
  return rows.map((row) => ({
    ...row,
    failure_rate: row.failure_rate === null ? null : Number(row.failure_rate),
  }))
}

async function supplierFailure(filters = {}) {
  const filter = jobFilter(filters, "j")
  const [rows] = await sequelize.query(
    `
    SELECT s.id,
           s.name,
           COUNT(j.id) FILTER (WHERE j.status IN ('completed', 'failed'))::int AS finished_jobs,
           COUNT(j.id) FILTER (WHERE j.status = 'failed')::int AS failed_jobs,
           COUNT(j.id) FILTER (WHERE j.status = 'in_progress')::int AS in_progress_jobs,
           CASE WHEN COUNT(j.id) FILTER (WHERE j.status IN ('completed', 'failed')) = 0 THEN NULL
                ELSE ROUND(100.0 * COUNT(j.id) FILTER (WHERE j.status = 'failed')
                     / COUNT(j.id) FILTER (WHERE j.status IN ('completed', 'failed')), 1)
           END AS failure_rate
    FROM suppliers s
    LEFT JOIN material_batches b ON b.supplier_id = s.id
    LEFT JOIN jobs j ON j.material_batch_id = b.id ${filter.sql}
    WHERE s.is_active = TRUE
    GROUP BY s.id, s.name
    ORDER BY failure_rate DESC NULLS LAST, s.name ASC
    `,
    { replacements: filter.replacements }
  )
  return withRates(rows)
}

async function batchFailure(filters = {}) {
  const filter = jobFilter(filters, "j")
  const [rows] = await sequelize.query(
    `
    SELECT b.id,
           b.material_type,
           b.status,
           s.id AS supplier_id,
           s.name AS supplier_name,
           COUNT(j.id) FILTER (WHERE j.status IN ('completed', 'failed'))::int AS finished_jobs,
           COUNT(j.id) FILTER (WHERE j.status = 'failed')::int AS failed_jobs,
           CASE WHEN COUNT(j.id) FILTER (WHERE j.status IN ('completed', 'failed')) = 0 THEN NULL
                ELSE ROUND(100.0 * COUNT(j.id) FILTER (WHERE j.status = 'failed')
                     / COUNT(j.id) FILTER (WHERE j.status IN ('completed', 'failed')), 1)
           END AS failure_rate
    FROM material_batches b
    JOIN suppliers s ON s.id = b.supplier_id
    LEFT JOIN jobs j ON j.material_batch_id = b.id ${filter.sql}
    GROUP BY b.id, b.material_type, b.status, s.id, s.name
    ORDER BY failure_rate DESC NULLS LAST, b.material_type ASC
    `,
    { replacements: filter.replacements }
  )
  return withRates(rows)
}

async function stageFailure(filters = {}) {
  const clauses = []
  const replacements = {}
  if (filters.from) {
    clauses.push("l.completed_at >= :from")
    replacements.from = filters.from
  }
  if (filters.to) {
    clauses.push("l.completed_at < (:to::date + INTERVAL '1 day')")
    replacements.to = filters.to
  }
  const dateFilter = clauses.length ? `AND ${clauses.join(" AND ")}` : ""

  const [rows] = await sequelize.query(
    `
    SELECT ps.id,
           ps.name,
           ps.order_no,
           COUNT(l.id)::int AS total_actions,
           COUNT(l.id) FILTER (WHERE l.result = 'fail')::int AS failed_actions,
           CASE WHEN COUNT(l.id) = 0 THEN NULL
                ELSE ROUND(100.0 * COUNT(l.id) FILTER (WHERE l.result = 'fail') / COUNT(l.id), 1)
           END AS failure_rate
    FROM process_stages ps
    LEFT JOIN job_stage_logs l ON l.stage_id = ps.id ${dateFilter}
    GROUP BY ps.id, ps.name, ps.order_no
    ORDER BY ps.order_no ASC
    `,
    { replacements }
  )
  return withRates(rows)
}

async function reasonFailure(filters = {}) {
  const clauses = ["l.result = 'fail'"]
  const replacements = {}
  if (filters.from) {
    clauses.push("l.completed_at >= :from")
    replacements.from = filters.from
  }
  if (filters.to) {
    clauses.push("l.completed_at < (:to::date + INTERVAL '1 day')")
    replacements.to = filters.to
  }

  const [rows] = await sequelize.query(
    `
    SELECT fr.id,
           fr.name,
           COUNT(l.id)::int AS failures
    FROM fail_reasons fr
    LEFT JOIN job_stage_logs l
      ON l.fail_reason_id = fr.id AND ${clauses.join(" AND ")}
    GROUP BY fr.id, fr.name
    ORDER BY failures DESC, fr.name ASC
    `,
    { replacements }
  )
  return rows
}

async function jobsWaitingByStage() {
  const [rows] = await sequelize.query(`
    SELECT ps.id AS stage_id,
           ps.name,
           COUNT(j.id)::int AS jobs
    FROM process_stages ps
    LEFT JOIN jobs j ON j.current_stage_id = ps.id AND j.status = 'in_progress'
    GROUP BY ps.id, ps.name, ps.order_no
    ORDER BY ps.order_no ASC
  `)
  return rows
}

async function activeBatchCount() {
  const [rows] = await sequelize.query(
    "SELECT COUNT(*)::int AS count FROM material_batches WHERE status = 'active'"
  )
  return rows[0] ? rows[0].count : 0
}

async function importedDieCount() {
  const [rows] = await sequelize.query("SELECT COUNT(*)::int AS count FROM imported_dies")
  return rows[0] ? rows[0].count : 0
}

async function dashboard({ recentLimit = 5 } = {}) {
  const [byStatus, waiting, recentFailures, activeBatches, importedDies] = await Promise.all([
    jobService.countByStatus(),
    jobsWaitingByStage(),
    jobService.recentFailures(recentLimit),
    activeBatchCount(),
    importedDieCount(),
  ])

  return {
    jobs: {
      inProgress: byStatus.in_progress || 0,
      completed: byStatus.completed || 0,
      failed: byStatus.failed || 0,
      total: (byStatus.in_progress || 0) + (byStatus.completed || 0) + (byStatus.failed || 0),
    },
    waiting,
    recentFailures,
    activeBatches,
    importedDies,
  }
}

module.exports = {
  supplierFailure,
  batchFailure,
  stageFailure,
  reasonFailure,
  dashboard,
}
