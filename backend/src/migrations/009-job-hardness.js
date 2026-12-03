"use strict"

/**
 * The hardness measured when the final process stage is passed. Required to
 * finish a job; stored as text so values like "58 HRC" or "210 HB" stay readable.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("jobs", "hardness", {
      type: Sequelize.STRING(60),
      allowNull: true,
    })
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("jobs", "hardness")
  },
}
