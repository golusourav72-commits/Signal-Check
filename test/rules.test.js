const test = require("node:test");
const assert = require("node:assert");
const { escapeHtml, redactContacts, ruleChecks } = require("../public/rules");

const empty = { headline: "", about: "", experience: "", education: "", skills: "", featured: "" };

test("escapeHtml neutralises markup", () => {
  assert.strictEqual(escapeHtml('<img src=x onerror="a()">'), "&lt;img src=x onerror=&quot;a()&quot;&gt;");
  assert.strictEqual(escapeHtml(null), "");
});

test("redactContacts removes emails and Indian mobile numbers", () => {
  const out = redactContacts("Mail me at a.b@example.com or +91 98765 43210");
  assert.ok(!out.includes("example.com"));
  assert.ok(!out.includes("43210"));
});

test("redactContacts keeps year ranges", () => {
  assert.strictEqual(redactContacts("B.Tech 2025-2029"), "B.Tech 2025-2029");
});

test("ruleChecks flags an empty profile", () => {
  const flags = ruleChecks(empty);
  for (const key of Object.keys(empty)) assert.ok(flags[key].length > 0, key);
});

test("ruleChecks accepts a strong headline", () => {
  const flags = ruleChecks({ ...empty, headline: "Aspiring SDE | C++ and React | Built 3 projects" });
  assert.deepStrictEqual(flags.headline, []);
});
