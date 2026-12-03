/**
 * Test environment bootstrap. Loaded before any application module.
 *
 * The suite always runs against a separate database so `sync({ force: true })`
 * can never touch development data:
 *   1. TEST_DATABASE_URL - use this database as-is.
 *   2. Otherwise derive "<name>_test" from DATABASE_URL (created on demand).
 */
const path = require("node:path")
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") })

if (!process.env.NODE_ENV) process.env.NODE_ENV = "test"
process.env.JWT_SECRET = process.env.JWT_SECRET || "dtqs-test-secret"
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS || "4"

const baseDatabaseUrl = process.env.DATABASE_URL

function deriveTestUrl(source) {
  if (!source) return ""
  const url = new URL(source)
  const database = url.pathname.replace(/^\//, "")
  // Jest runs global setup in the same process as in-band tests, so the value
  // may already be the test database. Do not append "_test" twice.
  if (process.env.TEST_DB_NAME) {
    if (database === process.env.TEST_DB_NAME) return source
  } else if (database.endsWith("_test")) {
    return source
  }
  const testDatabase = process.env.TEST_DB_NAME || `${database}_test`
  url.pathname = `/${testDatabase}`
  return url.toString()
}

const targetDatabaseUrl =
  process.env.TEST_DATABASE_URL || deriveTestUrl(baseDatabaseUrl)

if (!targetDatabaseUrl) {
  throw new Error(
    "Set DATABASE_URL or TEST_DATABASE_URL before running integration tests"
  )
}

process.env.DATABASE_URL = targetDatabaseUrl

module.exports = {
  baseDatabaseUrl,
  targetDatabaseUrl,
  usingDedicatedDatabase: Boolean(process.env.TEST_DATABASE_URL),
}
