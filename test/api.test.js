const test = require("node:test");
const assert = require("node:assert");
const { createApp } = require("../src/app");

// Start the app with fake outside services, run one test, then close it.
async function withApp(overrides, run) {
  const app = createApp({ getDb: () => null, callGemini: async () => ({}), mailer: null, ...overrides });
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body) =>
    fetch(base + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  try {
    await run({ base, post });
  } finally {
    server.close();
  }
}

test("serves the page but not server code", () =>
  withApp({}, async ({ base }) => {
    assert.strictEqual((await fetch(`${base}/`)).status, 200);
    assert.strictEqual((await fetch(`${base}/rubric.json`)).status, 200);
    for (const path of ["/server.js", "/package.json", "/src/app.js"]) {
      assert.strictEqual((await fetch(base + path)).status, 404, path);
    }
  }));

test("analyze returns a cleaned score", () =>
  withApp({ callGemini: async () => ({ overall_score: "7", top_3_priority_fixes: ["a", "b", "c", "d"] }) }, async ({ post }) => {
    const body = await (await post("/api/analyze", { targetRole: "sde", headline: "SDE" })).json();
    assert.strictEqual(body.overall_score, 7);
    assert.strictEqual(body.top_3_priority_fixes.length, 3);
  }));

test("roast rejects empty input", () =>
  withApp({}, async ({ post }) => assert.strictEqual((await post("/api/roast", {})).status, 400)));

test("an AI failure gives a clear 500", () =>
  withApp({ callGemini: async () => { throw new Error("down"); } }, async ({ post }) => {
    const res = await post("/api/analyze-resume", {});
    assert.strictEqual(res.status, 500);
    assert.ok((await res.json()).error);
  }));

test("an unknown GitHub user gives 404, a rate limit gives 503", async () => {
  for (const [status, expected] of [[404, 404], [403, 503]]) {
    await withApp({ fetchImpl: async () => new Response("no", { status }) }, async ({ post }) => {
      assert.strictEqual((await post("/api/github-score", { username: "x" })).status, expected);
    });
  }
});

test("reviews are disabled cleanly without a database", () =>
  withApp({}, async ({ post }) => assert.strictEqual((await post("/api/reviews", {})).status, 503)));
