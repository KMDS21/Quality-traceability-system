const { Model, DataTypes } = require("sequelize")

module.exports = (sequelize) => {
  class User extends Model {
    toJSON() {
      const values = { ...this.get({ plain: true }) }
      delete values.passwordHash
      delete values.password_hash
      return values
    }
  }

  User.init(
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(120), allowNull: false },
      email: {
        type: DataTypes.STRING(180),
        allowNull: false,
        unique: true,
        validate: { isEmail: true },
      },
      passwordHash: { type: DataTypes.STRING(255), allowNull: false },
      role: {
        type: DataTypes.ENUM("admin", "manager"),
        allowNull: false,
        defaultValue: "manager",
      },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { sequelize, modelName: "User", tableName: "users" }
  )

  return User
}
