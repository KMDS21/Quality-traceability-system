const { Model, DataTypes } = require("sequelize")

/**
 * The standard process for one plate type (and complexity, when the plate has
 * variants). Stages and hours live in ProcessTemplateStage.
 */
module.exports = (sequelize) => {
  class ProcessTemplate extends Model {}

  ProcessTemplate.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      plateTypeId: { type: DataTypes.INTEGER, allowNull: false },
      complexity: {
        type: DataTypes.ENUM("none", "simple", "medium", "complex"),
        allowNull: false,
        defaultValue: "none",
      },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      sequelize,
      modelName: "ProcessTemplate",
      tableName: "process_templates",
      indexes: [{ unique: true, fields: ["plate_type_id", "complexity"] }],
    }
  )

  return ProcessTemplate
}
