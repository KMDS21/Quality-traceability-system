require("dotenv").config()

const nodeEnv = process.env.NODE_ENV || "development"
const isProduction = nodeEnv === "production"

const config = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || "",
  db: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    name: process.env.DB_NAME || "dtqs",
    user: process.env.DB_USER || "dtqs_app",
    password: process.env.DB_PASSWORD || "",
    ssl: process.env.DB_SSL === "true",
  },
  jwt: {
    secret: process.env.JWT_SECRET || "",
    expiresIn: process.env.JWT_EXPIRES_IN || "12h",
  },
  cors: {
    origins: (process.env.CLIENT_URL || "http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  },
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS || 10),
}

if (!config.jwt.secret) {
  if (isProduction) {
    throw new Error("JWT_SECRET must be set in production")
  }
  config.jwt.secret = "dev-only-secret-change-me"
}

if (!config.databaseUrl && !config.db.password && !isProduction) {
  // A passwordless local role can be valid; the connection error will be explicit.
  config.db.password = config.db.password || undefined
}

module.exports = config
