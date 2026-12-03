require("./env")

const db = require("./db")

/**
 * Creates the isolated test database and its schema once per run. Skipped when
 * Jest is only running the unit suites.
 */
module.exports = async (globalConfig) => {
  const pattern = String(globalConfig.testPathPattern || "")
  if (pattern && !pattern.includes("integration")) return

  const originalDatabaseUrl = process.env.DATABASE_URL
  try {
    await db.initDb()
    await db.closeDb()
  } finally {
    // In-band workers share this process; hand them the development URL so
    // their own env bootstrap derives the test database exactly once.
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = originalDatabaseUrl
  }
}
