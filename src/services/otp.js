const { randomInt } = require("crypto");

const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

// One-time codes held in memory: enough for a single server instance.
function createOtpStore(now = Date.now) {
  const store = new Map();
  return {
    issue(email) {
      const code = String(randomInt(100000, 1000000)); // cryptographically secure
      store.set(email, { code, expiresAt: now() + TTL_MS, attempts: 0, verified: false });
      return code;
    },
    // Returns null on success, otherwise { status, error }
    verify(email, code) {
      const entry = store.get(email);
      if (!entry) return { status: 400, error: "Request a new code — none found for this email." };
      if (now() > entry.expiresAt) {
        store.delete(email);
        return { status: 400, error: "That code expired — request a new one." };
      }
      if (++entry.attempts > MAX_ATTEMPTS) {
        store.delete(email);
        return { status: 429, error: "Too many attempts — request a new code." };
      }
      if (entry.code !== code) return { status: 400, error: "Incorrect code." };
      entry.verified = true;
      return null;
    },
    isVerified: (email) => Boolean(store.get(email)?.verified),
    remove: (email) => store.delete(email),
  };
}

module.exports = { createOtpStore };
