const test = require("node:test");
const assert = require("node:assert");
const { createOtpStore } = require("../src/services/otp");
const { createGemini } = require("../src/services/gemini");

test("OTP: the right code verifies", () => {
  const otp = createOtpStore();
  const code = otp.issue("a@gmail.com");
  assert.strictEqual(otp.verify("a@gmail.com", code), null);
  assert.ok(otp.isVerified("a@gmail.com"));
});

test("OTP: locks after five wrong tries", () => {
  const otp = createOtpStore();
  otp.issue("a@gmail.com");
  for (let i = 0; i < 5; i++) assert.strictEqual(otp.verify("a@gmail.com", "x").status, 400);
  assert.strictEqual(otp.verify("a@gmail.com", "x").status, 429);
});

test("OTP: expires after ten minutes", () => {
  let time = 0;
  const otp = createOtpStore(() => time);
  const code = otp.issue("a@gmail.com");
  time = 11 * 60 * 1000;
  assert.match(otp.verify("a@gmail.com", code).error, /expired/);
});

test("Gemini: retries a temporary error, then parses the JSON", async () => {
  let calls = 0;
  const fetchImpl = async () =>
    ++calls === 1
      ? new Response("busy", { status: 503 })
      : Response.json({ candidates: [{ content: { parts: [{ text: '```json\n{"ok":true}\n```' }] } }] });
  const callGemini = createGemini({ geminiApiKey: "k", geminiModel: "m" }, { fetchImpl, baseDelayMs: 1 });
  assert.deepStrictEqual(await callGemini("hi"), { ok: true });
  assert.strictEqual(calls, 2);
});
