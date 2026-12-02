const bcrypt = require("bcryptjs")
const config = require("../config/env")
const { sequelize, User, ProcessStage, FailReason } = require("../models")

// Accounts created on a fresh database. Change a password after the first
// sign-in, or edit this list before running `npm run db:setup`.
const USERS = [
  { name: "System Admin", email: "admin@dtqs.com", password: "admin@123", role: "admin" },
  { name: "Shop Floor Manager", email: "manager@dtqs.com", password: "manager@123", role: "manager" },
]

// The stage order every new job follows until an admin reorders it.
const STAGES = [
  "Material Inspection",
  "Cutting",
  "Machining",
  "Heat Treatment",
  "Final Inspection",
]

// Reasons a manager can pick when a stage fails.
const REASONS = [
  "Crack",
  "Dimension Error",
  "Surface Defect",
  "Hardness Out of Range",
  "Material Contamination",
]

async function seedUsers(transaction) {
  const users = []
  for (const item of USERS) {
    const passwordHash = await bcrypt.hash(item.password, config.bcryptRounds)
    const [user] = await User.findOrCreate({
      where: { email: item.email },
      defaults: {
        name: item.name,
        passwordHash,
        role: item.role,
        isActive: true,
      },
      transaction,
    })
    users.push(user)
  }
  return users
}

async function seedStages(transaction) {
  const stages = []
  for (let index = 0; index < STAGES.length; index += 1) {
    const [stage] = await ProcessStage.findOrCreate({
      where: { orderNo: index + 1 },
      defaults: { name: STAGES[index], orderNo: index + 1, isActive: true },
      transaction,
    })
    stages.push(stage)
  }
  return stages
}

async function seedReasons(transaction) {
  const reasons = []
  for (const name of REASONS) {
    const [reason] = await FailReason.findOrCreate({
      where: { name },
      defaults: { name, isActive: true },
      transaction,
    })
    reasons.push(reason)
  }
  return reasons
}

module.exports = {
  async up() {
    return sequelize.transaction(async (transaction) => {
      await seedUsers(transaction)
      await seedStages(transaction)
      await seedReasons(transaction)
    })
  },

  async down() {
    return sequelize.transaction(async (transaction) => {
      await FailReason.destroy({ where: { name: REASONS }, transaction })
      await ProcessStage.destroy({ where: { name: STAGES }, transaction })
      await User.destroy({ where: { email: USERS.map((user) => user.email) }, transaction })
    })
  },
}
