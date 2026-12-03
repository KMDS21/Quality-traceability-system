require("dotenv").config()

const url = process.env.DATABASE_URL || ""
const ssl =
  process.env.DB_SSL === "true" ||
  /neon\.tech|sslmode=require|render\.com|supabase\.co/i.test(url)
const common = {
  dialect: "postgres",
  logging: false,
  define: { underscored: true },
  dialectOptions: ssl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  // Neon's pooled endpoint can inherit a stray search_path from a previous
  // client, so pin migrations to the public schema.
  hooks: {
    afterConnect: (connection) => connection.query("SET search_path TO public"),
  },
}

function fromUrl() {
  return { ...common, use_env_variable: "DATABASE_URL" }
}

function fromParts() {
  return {
    ...common,
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || "dtqs",
    username: process.env.DB_USER || "dtqs_app",
    password: process.env.DB_PASSWORD || "",
  }
}

const config = process.env.DATABASE_URL ? fromUrl() : fromParts()

module.exports = {
  development: config,
  test: config,
  production: config,
}
