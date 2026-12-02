"use strict"

/**
 * Die type -> plate type -> complexity -> process template.
 *
 * A plate type belongs to one die type (Solid or Hollow). Only Solid / Die and
 * Hollow / Mandrel carry the Simple / Medium / Complex variants. A process
 * template holds the ordered stages and the standard hours for each stage.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("plate_types", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      die_type_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "die_types", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      name: { type: Sequelize.STRING(80), allowNull: false },
      has_complexity: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
    })

    await queryInterface.addIndex("plate_types", ["die_type_id", "name"], {
      unique: true,
      name: "plate_types_die_name_unique",
    })

    await queryInterface.createTable("process_templates", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      plate_type_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "plate_types", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      complexity: {
        type: Sequelize.ENUM("none", "simple", "medium", "complex"),
        allowNull: false,
        defaultValue: "none",
      },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
    })

    await queryInterface.addIndex("process_templates", ["plate_type_id", "complexity"], {
      unique: true,
      name: "process_templates_plate_complexity_unique",
    })

    await queryInterface.createTable("process_template_stages", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      template_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "process_templates", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      stage_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "process_stages", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      order_no: { type: Sequelize.INTEGER, allowNull: false },
      planned_hours: { type: Sequelize.DECIMAL(6, 2), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
    })

    await queryInterface.addIndex("process_template_stages", ["template_id", "order_no"], {
      unique: true,
      name: "process_template_stages_order_unique",
    })
    await queryInterface.addIndex("process_template_stages", ["template_id", "stage_id"], {
      unique: true,
      name: "process_template_stages_stage_unique",
    })

    await queryInterface.addColumn("jobs", "plate_type_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: "plate_types", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    })
    await queryInterface.addColumn("jobs", "complexity", {
      type: Sequelize.ENUM("none", "simple", "medium", "complex"),
      allowNull: false,
      defaultValue: "none",
    })
    await queryInterface.addColumn("jobs", "template_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: "process_templates", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    })
    await queryInterface.addIndex("jobs", ["plate_type_id"], { name: "jobs_plate_type_idx" })

    await queryInterface.addColumn("job_stages", "planned_hours", {
      type: Sequelize.DECIMAL(6, 2),
      allowNull: true,
    })

    // Seed the fixed plate structure onto the existing Solid / Hollow die types.
    const [dieTypes] = await queryInterface.sequelize.query(
      "SELECT id, LOWER(name) AS name FROM die_types WHERE LOWER(name) IN ('solid', 'hollow')"
    )
    const byName = new Map(dieTypes.map((row) => [row.name, row.id]))
    const now = new Date()
    const rows = []
    const add = (dieName, plates) => {
      const dieTypeId = byName.get(dieName)
      if (!dieTypeId) return
      plates.forEach((plate, index) => {
        rows.push({
          die_type_id: dieTypeId,
          name: plate.name,
          has_complexity: plate.hasComplexity,
          sort_order: index + 1,
          is_active: true,
          created_at: now,
          updated_at: now,
        })
      })
    }

    add("solid", [
      { name: "Die", hasComplexity: true },
      { name: "Feeder", hasComplexity: false },
      { name: "Backer", hasComplexity: false },
    ])
    add("hollow", [
      { name: "Die", hasComplexity: false },
      { name: "Mandrel", hasComplexity: true },
      { name: "Backer", hasComplexity: false },
    ])

    if (rows.length > 0) {
      await queryInterface.bulkInsert("plate_types", rows)
    }
  },

  async down(queryInterface) {
    await queryInterface.removeIndex("jobs", "jobs_plate_type_idx")
    await queryInterface.removeColumn("job_stages", "planned_hours")
    await queryInterface.removeColumn("jobs", "template_id")
    await queryInterface.removeColumn("jobs", "complexity")
    await queryInterface.removeColumn("jobs", "plate_type_id")

    await queryInterface.dropTable("process_template_stages")
    await queryInterface.dropTable("process_templates")
    await queryInterface.dropTable("plate_types")

    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_process_templates_complexity"')
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_jobs_complexity"')
  },
}
