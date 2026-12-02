const { Sequelize } = require("sequelize")

/**
 * The supplier contact column is no longer used.
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.removeColumn("suppliers", "contact")
  },

  async down(queryInterface) {
    await queryInterface.addColumn("suppliers", "contact", {
      type: Sequelize.STRING(200),
      allowNull: true,
    })
  },
}