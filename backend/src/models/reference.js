const { Model, DataTypes } = require("sequelize")

/** The main work: a customer order that holds one or more sections. */
module.exports = (sequelize) => {
  class Reference extends Model {}

  Reference.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      referenceNo: { type: DataTypes.STRING(80), allowNull: false, unique: true },
      notes: { type: DataTypes.TEXT, allowNull: true },
      createdBy: { type: DataTypes.INTEGER, allowNull: true },
    },
    {
      sequelize,
      modelName: "Reference",
      tableName: "references",
    }
  )

  return Reference
}
