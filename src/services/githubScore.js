const RECENT_MS = 90 * 24 * 60 * 60 * 1000;

// Rule-based score out of 10 from public GitHub data (no AI cost).
function scoreGithub(user, repos, now = Date.now()) {
  const issues = [];
  const strengths = [];
  let score = 0;

  // Profile completeness (2 pts)
  if (user.bio && user.bio.trim().length > 5) {
    score += 1;
    strengths.push("Profile has a bio.");
  } else {
    issues.push("Add a short bio to your GitHub profile — it's prime real estate recruiters check first.");
  }
  if (user.blog || user.company || user.location) {
    score += 1;
    strengths.push("Profile includes contact/context details (website, company, or location).");
  } else {
    issues.push("Add a portfolio link, company, or location to your GitHub profile.");
  }

  // Repo volume (2 pts)
  const publicRepos = user.public_repos || 0;
  if (publicRepos >= 8) score += 2;
  else if (publicRepos >= 3) score += 1;
  if (publicRepos < 3) issues.push("Fewer than 3 public repos — build and push more projects publicly.");
  else strengths.push(`${publicRepos} public repositories.`);

  // Descriptions (2 pts)
  const withDescription = repos.filter((r) => r.description && r.description.trim()).length;
  const descRatio = repos.length ? withDescription / repos.length : 0;
  if (descRatio >= 0.7) score += 2;
  else if (descRatio >= 0.4) score += 1;
  if (descRatio < 0.7) issues.push("Many repos are missing descriptions — add a one-line summary to each.");
  else strengths.push("Most repos have clear descriptions.");

  // Recent activity (2 pts)
  const recent = repos.filter((r) => r.pushed_at && now - new Date(r.pushed_at).getTime() < RECENT_MS).length;
  score += Math.min(2, recent);
  if (recent === 0) issues.push("No pushes in the last 90 days — recruiters read this as inactivity.");
  else strengths.push("Active with commits in the last 90 days.");

  // Language diversity (2 pts)
  const languages = new Set(repos.map((r) => r.language).filter(Boolean));
  if (languages.size >= 3) score += 2;
  else if (languages.size >= 2) score += 1;
  if (languages.size < 2) issues.push("Limited language diversity — showcase range across a couple of stacks.");
  else strengths.push(`Uses ${languages.size} different languages across repos.`);

  const topRepos = [...repos]
    .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
    .slice(0, 5)
    .map((r) => ({ name: r.name, stars: r.stargazers_count || 0, language: r.language, url: r.html_url }));

  return {
    score: Math.min(10, score),
    username: user.login,
    avatar: user.avatar_url,
    publicRepos,
    followers: user.followers || 0,
    topLanguages: [...languages].slice(0, 5),
    topRepos,
    issues,
    strengths,
  };
}

module.exports = { scoreGithub };
