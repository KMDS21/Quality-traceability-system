const express = require("express")
const helmet = require("helmet")
const cors = require("cors")
const morgan = require("morgan")
const config = require("./config/env")
const routes = require("./routes")
const { notFound, errorHandler } = require("./middleware/errorHandler")

function createApp() {
  const app = express()

  app.set("trust proxy", 1)
  app.use(helmet())
  app.use(
    cors({
      origin: config.isProduction ? config.cors.origins : true,
      credentials: false,
    })
  )

  if (config.nodeEnv !== "test") app.use(morgan("tiny"))
  app.use(express.json({ limit: "1mb" }))

  app.get("/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() })
  })

  app.use("/api", routes)

  app.use(notFound)
  app.use(errorHandler)

  return app
}

module.exports = { createApp }
