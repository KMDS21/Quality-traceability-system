const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class MaterialBatch extends Model {}

  MaterialBatch.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      supplierId: { type: DataTypes.INTEGER, allowNull: false },
      materialType: { type: DataTypes.STRING(120), allowNull: false },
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
      indexes: [{ unique: true, fields: ["supplier_id", "material_type"] }],
    }
  )

  return MaterialBatch
}
