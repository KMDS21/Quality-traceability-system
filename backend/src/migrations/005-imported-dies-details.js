"use strict"

const { QueryTypes } = require("sequelize")

/**
 * Imported dies now link to real records: a supplier, a plant and a die type,
 * plus a rack number, and the import date is renamed to the received date.
 * The old free-text die_type / source columns are converted into links, adding
 * the missing catalogue entries so no record loses its data.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { sequelize } = queryInterface

    await queryInterface.addColumn("imported_dies", "supplier_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: "suppliers", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    })
    await queryInterface.addColumn("imported_dies", "plant_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: "plants", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    })
    await queryInterface.addColumn("imported_dies", "die_type_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: "die_types", key: "id" },
      onDelete: "SET NULL",
      onUpdate: "CASCADE",
    })
    await queryInterface.addColumn("imported_dies", "rack_number", {
      type: Sequelize.STRING(120),
      allowNull: true,
    })

    await queryInterface.renameColumn("imported_dies", "import_date", "receive_date")

    const rows = await sequelize.query(
      "SELECT id, die_type, source FROM imported_dies",
      { type: QueryTypes.SELECT }
    )

    for (const row of rows) {
      const dieTypeId = await resolveId(
        sequelize,
        "die_types",
        row.die_type,
        "die_type"
      )
      const supplierId = await resolveId(sequelize, "suppliers", row.source, "source")

      if (dieTypeId || supplierId) {
        await sequelize.query(
          "UPDATE imported_dies SET die_type_id = COALESCE($1, die_type_id), supplier_id = COALESCE($2, supplier_id) WHERE id = $3",
          { bind: [dieTypeId, supplierId, row.id] }
        )
      }
    }

    await queryInterface.removeColumn("imported_dies", "die_type")
    await queryInterface.removeColumn("imported_dies", "source")
  },

  async down(queryInterface, Sequelize) {
    const { sequelize } = queryInterface

    await queryInterface.addColumn("imported_dies", "die_type", {
      type: Sequelize.STRING(160),
      allowNull: true,
    })
    await queryInterface.addColumn("imported_dies", "source", {
      type: Sequelize.STRING(200),
      allowNull: true,
    })

    await sequelize.query(
      "UPDATE imported_dies SET die_type = (SELECT name FROM die_types WHERE die_types.id = imported_dies.die_type_id), source = (SELECT name FROM suppliers WHERE suppliers.id = imported_dies.supplier_id)"
    )

    await queryInterface.renameColumn("imported_dies", "receive_date", "import_date")

    await queryInterface.removeColumn("imported_dies", "die_type_id")
    await queryInterface.removeColumn("imported_dies", "supplier_id")
    await queryInterface.removeColumn("imported_dies", "plant_id")
    await queryInterface.removeColumn("imported_dies", "rack_number")
  },
}

/**
 * Find a catalogue row by case-insensitive name, creating it when missing.
 * Returns the id, or null for an empty value.
 */
async function resolveId(sequelize, table, value, label) {
  const text = typeof value === "string" ? value.trim() : ""
  if (!text) return null

  const existing = await sequelize.query(
    `SELECT id FROM ${table} WHERE LOWER(name) = LOWER($1) LIMIT 1`,
    { bind: [text], type: QueryTypes.SELECT }
  )
  if (existing.length > 0) return existing[0].id

  const inserted = await sequelize.query(
    `INSERT INTO ${table} (name, is_active, created_at, updated_at) VALUES ($1, true, NOW(), NOW()) RETURNING id`,
    { bind: [text], type: QueryTypes.SELECT }
  )
  return inserted[0].id
}
