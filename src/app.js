const express = require("express");
const cors = require("cors");
const path = require("path");
const rateLimit = require("express-rate-limit");

const analyzeRoutes = require("./routes/analyze");
const githubRoutes = require("./routes/github");
const reviewRoutes = require("./routes/reviews");
const statsRoutes = require("./routes/stats");

const PUBLIC_DIR = path.join(__dirname, "..", "public");

// Outside services are passed in, so tests can replace them with fakes.
function createApp(deps) {
  const app = express();
  app.set("trust proxy", 1); // needed behind Render's reverse proxy (express-rate-limit)
  app.use(cors());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.static(PUBLIC_DIR)); // only the front end is public

  // 20 requests per 15 minutes per IP, to protect the Gemini quota
  app.use(
    "/api/",
    rateLimit({
      skip: (req) => req.method === "GET" && ["/stats", "/reviews"].includes(req.path),
      windowMs: 15 * 60 * 1000,
      max: 20,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: "Too many requests — please wait a few minutes before scanning again." },
    })
  );

  app.use("/api", analyzeRoutes(deps), githubRoutes(deps), reviewRoutes(deps), statsRoutes(deps));
  app.get("/health", (req, res) => res.json({ status: "ok" }));
  return app;
}

module.exports = { createApp };
