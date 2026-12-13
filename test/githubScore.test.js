const test = require("node:test");
const assert = require("node:assert");
const { scoreGithub } = require("../src/services/githubScore");

const NOW = new Date("2026-06-01").getTime();
const repo = (language, pushed_at = "2026-05-20") => ({ name: language, language, description: "d", pushed_at });

test("a complete, active profile scores 10", () => {
  const user = { bio: "Student developer", location: "India", public_repos: 9 };
  const result = scoreGithub(user, [repo("JavaScript"), repo("C++"), repo("Python")], NOW);
  assert.strictEqual(result.score, 10);
  assert.deepStrictEqual(result.issues, []);
});

test("an empty profile scores 0 with advice", () => {
  const result = scoreGithub({}, [], NOW);
  assert.strictEqual(result.score, 0);
  assert.ok(result.issues.length >= 5);
});

test("old pushes do not count as recent activity", () => {
  const result = scoreGithub({}, [repo("C++", "2025-01-01")], NOW);
  assert.ok(result.issues.some((i) => i.includes("90 days")));
});
