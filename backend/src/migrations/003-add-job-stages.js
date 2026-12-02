const { Sequelize } = require("sequelize")

/**
 * Every job now owns an ordered list of the stages it runs. Existing jobs are
 * backfilled with the current global stage order so their pages and logs keep
 * working exactly as before.
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable("job_stages", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      job_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "jobs", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      stage_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "process_stages", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      order_no: { type: Sequelize.INTEGER, allowNull: false },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
    })

    await queryInterface.addIndex("job_stages", ["job_id", "order_no"], {
      unique: true,
      name: "job_stages_job_id_order_no_unique",
    })
    await queryInterface.addIndex("job_stages", ["job_id", "stage_id"], {
      unique: true,
      name: "job_stages_job_id_stage_id_unique",
    })

    const [jobs] = await queryInterface.sequelize.query("SELECT id FROM jobs ORDER BY id ASC")
    const [stages] = await queryInterface.sequelize.query(
      "SELECT id FROM process_stages ORDER BY order_no ASC"
    )

    if (jobs.length && stages.length) {
      const now = new Date()
      const rows = []
      for (const job of jobs) {
        stages.forEach((stage, index) => {
          rows.push({
            job_id: job.id,
            stage_id: stage.id,
            order_no: index + 1,
            created_at: now,
            updated_at: now,
          })
        })
      }
      await queryInterface.bulkInsert("job_stages", rows)
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("job_stages")
  },
}