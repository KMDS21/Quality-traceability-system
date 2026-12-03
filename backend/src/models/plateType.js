const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class PlateType extends Model {}

  PlateType.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      dieTypeId: { type: DataTypes.INTEGER, allowNull: false },
      name: { type: DataTypes.STRING(80), allowNull: false },
      hasComplexity: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      sequelize,
      modelName: "PlateType",
      tableName: "plate_types",
      indexes: [{ unique: true, fields: ["die_type_id", "name"] }],
    }
  )

  return PlateType
}
