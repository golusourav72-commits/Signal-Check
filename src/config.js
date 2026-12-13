// Every environment variable the app reads, in one place.
function loadConfig(env) {
  return {
    port: env.PORT || 3000,
    geminiApiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL || "gemini-2.0-flash",
    mongoUri: env.MONGODB_URI,
    mailScriptUrl: env.MAIL_SCRIPT_URL,
    mailScriptSecret: env.MAIL_SCRIPT_SECRET,
    githubToken: env.GITHUB_TOKEN,
  };
}

module.exports = { loadConfig };
