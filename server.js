require("dotenv").config();
const { createApp } = require("./src/app");
const { loadConfig } = require("./src/config");
const { connectDB } = require("./src/services/db");
const { createGemini } = require("./src/services/gemini");
const { createMailer } = require("./src/services/mail");

const config = loadConfig(process.env);

let db = null;
connectDB(config.mongoUri).then((connected) => (db = connected));

const app = createApp({
  getDb: () => db,
  callGemini: createGemini(config),
  mailer: createMailer(config),
  githubToken: config.githubToken,
});

app.listen(config.port, () => console.log(`Signal Check server running on port ${config.port}`));
