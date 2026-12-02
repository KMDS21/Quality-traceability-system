const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class MaterialBatch extends Model {}

  MaterialBatch.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      supplierId: { type: DataTypes.INTEGER, allowNull: false },
      plantId: { type: DataTypes.INTEGER, allowNull: false },
      batchNo: { type: DataTypes.STRING(80), allowNull: false },
      materialType: { type: DataTypes.STRING(120), allowNull: false },
      receivedDate: { type: DataTypes.DATEONLY, allowNull: true },
      quantity: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
      unit: { type: DataTypes.STRING(20), allowNull: true },
      status: {
        type: DataTypes.ENUM("active", "quarantined", "closed"),
        allowNull: false,
        defaultValue: "active",
      },
      remarks: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      sequelize,
      modelName: "MaterialBatch",
      tableName: "material_batches",
      indexes: [{ unique: true, fields: ["supplier_id", "batch_no"] }],
    }
  )

  return MaterialBatch
}
