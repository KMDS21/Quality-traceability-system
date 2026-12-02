const { Sequelize } = require("sequelize")

/**
 * Workstations are the physical places a stage runs at. They are a managed
 * list so a stage stores a reference instead of repeating a free-text name.
 */
module.exports = {
  async up(queryInterface) {
    await queryInterface.createTable("workstations", {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(160), allowNull: false, unique: true },
      location: { type: Sequelize.STRING(200), allowNull: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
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

    // Nullable so the stages that already exist survive the migration. The
    // stage form requires a workstation from this point on.
    await queryInterface.addColumn("process_stages", "workstation_id", {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: "workstations", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
    })
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("process_stages", "workstation_id")
    await queryInterface.dropTable("workstations")
  },
}