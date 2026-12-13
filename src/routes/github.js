const express = require("express");
const { scoreGithub } = require("../services/githubScore");

module.exports = ({ githubToken, fetchImpl = fetch }) => {
  const router = express.Router();

  router.post("/github-score", async (req, res) => {
    try {
      const { username } = req.body || {};
      if (!username || typeof username !== "string") {
        return res.status(400).json({ error: "GitHub username is required." });
      }

      const headers = { "User-Agent": "signal-check-app", Accept: "application/vnd.github+json" };
      if (githubToken) headers.Authorization = `Bearer ${githubToken}`;
      const base = `https://api.github.com/users/${encodeURIComponent(username)}`;

      const userRes = await fetchImpl(base, { headers });
      if (!userRes.ok) {
        console.error("GitHub API:", userRes.status, await userRes.text());
        return userRes.status === 404
          ? res.status(404).json({ error: `GitHub user "${username}" not found.` })
          : res.status(503).json({ error: "GitHub request failed. Try again later." });
      }
      const user = await userRes.json();

      const reposRes = await fetchImpl(`${base}/repos?sort=pushed&per_page=15`, { headers });
      const repos = reposRes.ok ? await reposRes.json() : [];

      res.json(scoreGithub(user, repos));
    } catch (err) {
      console.error("github-score error:", err.message);
      res.status(500).json({ error: "Failed to fetch GitHub data." });
    }
  });

  return router;
};
