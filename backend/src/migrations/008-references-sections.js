"use strict"

/**
 * Reference -> section -> die.
 *
 * A reference is the main work (a customer order). Under it, a section groups
 * identical dies: same die type, plate, complexity, plant, raw material and one
 * shared rack. Every die in the section is still its own job, so it keeps its
 * own stage history, failures and PDF.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("references", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      reference_no: { type: Sequelize.STRING(80), allowNull: false, unique: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "users", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
    })

    await queryInterface.createTable("sections", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      reference_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "references", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE",
      },
      section_no: { type: Sequelize.STRING(40), allowNull: false },
      die_type_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "die_types", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      plate_type_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "plate_types", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
      complexity: {
        type: Sequelize.ENUM("none", "simple", "medium", "complex"),
        allowNull: false,
        defaultValue: "none",
      },
      plant_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "plants", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      material_batch_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "material_batches", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE",
      },
      template_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "process_templates", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
      rack_no: { type: Sequelize.STRING(120), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_by: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "users", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE",
      },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
    })

    await queryInterface.addIndex("sections", ["reference_id", "section_no"], {
      unique: true,
      name: "sections_reference_section_unique",
    })

    await queryInterface.addColumn("jobs", "section_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: "sections", key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    })
    await queryInterface.addColumn("jobs", "die_no", {
      type: Sequelize.INTEGER,
      allowNull: true,
    })

    await queryInterface.addIndex("jobs", ["section_id", "die_no"], {
      unique: true,
      name: "jobs_section_die_unique",
    })
  },

  async down(queryInterface) {
    await queryInterface.removeIndex("jobs", "jobs_section_die_unique")
    await queryInterface.removeColumn("jobs", "die_no")
    await queryInterface.removeColumn("jobs", "section_id")

    await queryInterface.dropTable("sections")
    await queryInterface.dropTable("references")

    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_sections_complexity"')
  },
}
