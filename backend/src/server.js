const { createApp } = require("./app")
const { sequelize } = require("./models")
const config = require("./config/env")

async function start() {
  await sequelize.authenticate()

  const app = createApp()
  const server = app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`DTQS API listening on port ${config.port} (${config.nodeEnv})`)
  })

  const shutdown = async (signal) => {
    // eslint-disable-next-line no-console
    console.log(`${signal} received, shutting down`)
    server.close(async () => {
      await sequelize.close()
      process.exit(0)
    })
  }

  process.on("SIGINT", () => shutdown("SIGINT"))
  process.on("SIGTERM", () => shutdown("SIGTERM"))
}

start().catch((error) => {
  // eslint-disable-next-line no-console
  console.error("Unable to start the API:", error.message)
  process.exit(1)
})
