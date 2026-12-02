const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class ImportedDie extends Model {}

  ImportedDie.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      refNo: { type: DataTypes.STRING(80), allowNull: false, unique: true },
      dieType: { type: DataTypes.STRING(160), allowNull: false },
      source: { type: DataTypes.STRING(200), allowNull: true },
      importDate: { type: DataTypes.DATEONLY, allowNull: true },
      quantity: { type: DataTypes.INTEGER, allowNull: true },
      status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: "in_stock" },
      remarks: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      sequelize,
      modelName: "ImportedDie",
      tableName: "imported_dies",
    }
  )

  return ImportedDie
}
