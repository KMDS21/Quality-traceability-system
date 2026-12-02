const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class ImportedDie extends Model {}

  ImportedDie.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      refNo: { type: DataTypes.STRING(80), allowNull: false, unique: true },
      dieTypeId: { type: DataTypes.INTEGER, allowNull: true },
      supplierId: { type: DataTypes.INTEGER, allowNull: true },
      plantId: { type: DataTypes.INTEGER, allowNull: true },
      rackNumber: { type: DataTypes.STRING(120), allowNull: true },
      receiveDate: { type: DataTypes.DATEONLY, allowNull: true },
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
