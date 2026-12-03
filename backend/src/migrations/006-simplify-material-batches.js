"use strict"

const { QueryTypes } = require("sequelize")

/**
 * A material batch is now just "this supplier's supply of this material".
 * Batch numbers, plant, quantity, unit and receive date are removed, and the
 * supplier + material pair becomes the unique identity of a batch.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { sequelize } = queryInterface

    // Merge any duplicates onto the oldest row so the new unique index holds.
    const duplicates = await sequelize.query(
      `SELECT supplier_id, material_type, ARRAY_AGG(id ORDER BY id) AS ids
       FROM material_batches
       GROUP BY supplier_id, material_type
       HAVING COUNT(*) > 1`,
      { type: QueryTypes.SELECT }
    )

    for (const row of duplicates) {
      const ids = row.ids || []
      if (ids.length < 2) continue
      const keep = ids[0]
      const remove = ids.slice(1)
      await sequelize.query(
        "UPDATE jobs SET material_batch_id = $1 WHERE material_batch_id = ANY($2::int[])",
        { bind: [keep, remove] }
      )
      await sequelize.query("DELETE FROM material_batches WHERE id = ANY($1::int[])", {
        bind: [remove],
      })
    }

    await queryInterface.removeIndex(
      "material_batches",
      "material_batches_supplier_batch_unique"
    )

    await queryInterface.removeColumn("material_batches", "batch_no")
    await queryInterface.removeColumn("material_batches", "plant_id")
    await queryInterface.removeColumn("material_batches", "quantity")
    await queryInterface.removeColumn("material_batches", "unit")
    await queryInterface.removeColumn("material_batches", "received_date")

    await queryInterface.addIndex("material_batches", ["supplier_id", "material_type"], {
      unique: true,
      name: "material_batches_supplier_material_unique",
    })
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex(
      "material_batches",
      "material_batches_supplier_material_unique"
    )

    await queryInterface.addColumn("material_batches", "batch_no", {
      type: Sequelize.STRING(80),
      allowNull: true,
    })
    await queryInterface.addColumn("material_batches", "plant_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
    })
    await queryInterface.addColumn("material_batches", "quantity", {
      type: Sequelize.DECIMAL(12, 2),
      allowNull: true,
    })
    await queryInterface.addColumn("material_batches", "unit", {
      type: Sequelize.STRING(20),
      allowNull: true,
    })
    await queryInterface.addColumn("material_batches", "received_date", {
      type: Sequelize.DATEONLY,
      allowNull: true,
    })

    await queryInterface.sequelize.query(
      "UPDATE material_batches SET batch_no = 'MAT-' || id"
    )

    await queryInterface.addIndex("material_batches", ["supplier_id", "batch_no"], {
      unique: true,
      name: "material_batches_supplier_batch_unique",
    })
  },
}
