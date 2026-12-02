const { Sequelize } = require("sequelize")
const config = require("./env")

const options = {
  dialect: "postgres",
  logging: false,
  define: {
    underscored: true,
  },
  pool: {
    max: config.isProduction ? 5 : 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
}

// Neon (and most hosted Postgres providers) require TLS. Honour DB_SSL, and
// enable it automatically when the connection string says so or points at Neon.
const hostedUrl = /neon\.tech|sslmode=require|render\.com|supabase\.co/i.test(config.databaseUrl)
if (config.db.ssl || hostedUrl) {
  options.dialectOptions = { ssl: { require: true, rejectUnauthorized: false } }
}

const sequelize = config.databaseUrl
  ? new Sequelize(config.databaseUrl, options)
  : new Sequelize(config.db.name, config.db.user, config.db.password, {
      ...options,
      host: config.db.host,
      port: config.db.port,
    })

module.exports = sequelize
