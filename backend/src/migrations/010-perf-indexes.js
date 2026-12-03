"use strict"

/**
 * Indexes for the list, report and trace queries.
 *
 * The first schema already indexed the obvious foreign keys. These cover the
 * filter/order combinations used by the jobs list, the failure reports and the
 * audit log, plus trigram indexes for the ILIKE '%term%' searches.
 *
 * Created with IF NOT EXISTS so the migration can be re-run after a partial
 * failure without duplicating work.
 */
const TRIGRAM_INDEXES = [
  ["jobs", "job_no", "jobs_job_no_trgm_idx"],
  ["sections", "section_no", "sections_section_no_trgm_idx"],
  ["sections", "rack_no", "sections_rack_no_trgm_idx"],
  ["references", "reference_no", "references_reference_no_trgm_idx"],
  ["imported_dies", "ref_no", "imported_dies_ref_no_trgm_idx"],
  ["imported_dies", "rack_number", "imported_dies_rack_trgm_idx"],
  ["suppliers", "name", "suppliers_name_trgm_idx"],
  ["material_batches", "material_type", "batches_material_trgm_idx"],
]

const BTREE_INDEXES = [
  ["jobs", "status, created_at", "jobs_status_created_at_idx"],
  ["jobs", "plant_id", "jobs_plant_idx"],
  ["jobs", "die_type_id", "jobs_die_type_idx"],
  ["job_stage_logs", "completed_at", "logs_completed_at_idx"],
  ["job_stage_logs", "fail_reason_id", "logs_fail_reason_idx"],
  ["audit_logs", "entity, entity_id", "audit_entity_entity_id_idx"],
  ["imported_dies", "receive_date", "imported_dies_receive_date_idx"],
]

module.exports = {
  async up(queryInterface) {
    for (const [table, columns, name] of BTREE_INDEXES) {
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS "${name}" ON "${table}" (${columns})`
      )
    }

    // ILIKE '%term%' cannot use a btree index. pg_trgm makes the search fields
    // indexable; Neon supports the extension on every plan.
    await queryInterface.sequelize.query("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    for (const [table, column, name] of TRIGRAM_INDEXES) {
      await queryInterface.sequelize.query(
        `CREATE INDEX IF NOT EXISTS "${name}" ON "${table}" USING gin ("${column}" gin_trgm_ops)`
      )
    }
  },

  async down(queryInterface) {
    for (const [, , name] of TRIGRAM_INDEXES) {
      await queryInterface.sequelize.query(`DROP INDEX IF EXISTS "${name}"`)
    }
    for (const [, , name] of BTREE_INDEXES) {
      await queryInterface.sequelize.query(`DROP INDEX IF EXISTS "${name}"`)
    }
  },
}
