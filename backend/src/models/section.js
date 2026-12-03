const { Model, DataTypes } = require("sequelize")

/**
 * A group of identical dies made from one die type / plate / complexity, kept
 * together under one shared rack. Each die is still a separate job.
 */
module.exports = (sequelize) => {
  class Section extends Model {}

  Section.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      referenceId: { type: DataTypes.INTEGER, allowNull: false },
      sectionNo: { type: DataTypes.STRING(40), allowNull: false },
      dieTypeId: { type: DataTypes.INTEGER, allowNull: false },
      plateTypeId: { type: DataTypes.INTEGER, allowNull: true },
      complexity: {
        type: DataTypes.ENUM("none", "simple", "medium", "complex"),
        allowNull: false,
        defaultValue: "none",
      },
      plantId: { type: DataTypes.INTEGER, allowNull: false },
      materialBatchId: { type: DataTypes.INTEGER, allowNull: false },
      templateId: { type: DataTypes.INTEGER, allowNull: true },
      rackNo: { type: DataTypes.STRING(120), allowNull: true },
      notes: { type: DataTypes.TEXT, allowNull: true },
      createdBy: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      sequelize,
      modelName: "Section",
      tableName: "sections",
      indexes: [{ unique: true, fields: ["reference_id", "section_no"] }],
    }
  )

  return Section
}
