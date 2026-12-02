const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class AuditLog extends Model {}

  AuditLog.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: true },
      action: { type: DataTypes.STRING(40), allowNull: false },
      entity: { type: DataTypes.STRING(60), allowNull: false },
      entityId: { type: DataTypes.INTEGER, allowNull: true },
      oldValue: { type: DataTypes.JSONB, allowNull: true },
      newValue: { type: DataTypes.JSONB, allowNull: true },
    },
    {
      sequelize,
      modelName: "AuditLog",
      tableName: "audit_logs",
      timestamps: true,
      updatedAt: false,
      indexes: [{ fields: ["created_at"] }, { fields: ["entity", "entity_id"] }],
    }
  )

  return AuditLog
}
