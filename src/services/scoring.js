const RUBRIC = require("../../public/rubric.json");
const SECTION_KEYS = RUBRIC.sections.map((s) => s.key);
const RESUME_SECTION_KEYS = RUBRIC.resumeSections.map((s) => s.key);

async function scoreSections(sectionDefs, sectionKeys, profileData, roleLabel, kind, callGemini) {
  const sectionsText = sectionKeys
    .map((key) => {
      const section = sectionDefs.find((s) => s.key === key);
      const value = String(profileData[key] || "").trim() || "(empty)";
      return `### ${section.label}\n${value}`;
    })
    .join("\n\n");

  const prompt = `
You are an expert ${kind} reviewer helping a candidate targeting **${roleLabel}** roles at top companies.

Review the following ${kind} sections and score them specifically for a ${roleLabel} career path — judge relevance, keywords, and impact through that lens (e.g. for Data Science focus on ML/stats signal, for Product Management focus on strategy/stakeholder signal, for Digital Marketing focus on campaign/growth signal, for UI/UX Design focus on design process/tools signal, for SDE/Full Stack/Frontend/Backend focus on coding/systems signal, for Cybersecurity focus on security tooling/frameworks, for DevOps focus on CI/CD and infra signal, for Finance focus on modeling/analysis signal).

${sectionsText}

Return ONLY a valid JSON object with this exact shape, no markdown, no explanation:
{
  "overall_score": <number 0-10, one decimal allowed, weighted average across all sections>,
  "top_3_priority_fixes": [<string>, <string>, <string>],
  "sections": {
    ${sectionKeys
      .map(
        (key) => `"${key}": { "score": <number 0-10>, "issues": [<string>, ...], "strengths": [<string>, ...], "rewrite_suggestion": <string or null> }`
      )
      .join(",\n    ")}
  }
}

Scoring guide: 7.5-10 is strong, 5-7.4 needs improvement, 0-4.9 is weak.
Be specific and actionable — reference the actual content given, not generic advice.
If a section is empty, score it low and say so in "issues".
`.trim();

  const result = await callGemini(prompt);
  result.overall_score = Number(result.overall_score) || 0;
  result.top_3_priority_fixes = Array.isArray(result.top_3_priority_fixes) ? result.top_3_priority_fixes.slice(0, 3) : [];
  result.sections = result.sections || {};
  return result;
}

function getRoleLabel(targetRole) {
  const roleMeta = (RUBRIC.targetRoles || []).find((r) => r.key === targetRole);
  return roleMeta ? roleMeta.label : "Software Development (SDE)";
}

module.exports = { RUBRIC, SECTION_KEYS, RESUME_SECTION_KEYS, scoreSections, getRoleLabel };
