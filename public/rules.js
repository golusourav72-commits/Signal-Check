// Pure helpers shared by the page and the tests (no DOM, no network).

// Escape text before it goes into innerHTML. AI and API output is untrusted.
function escapeHtml(value) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? "").replace(/[&<>"']/g, (c) => map[c]);
}

// ---------- Strip contact details before PDF text leaves the browser ----------
function redactContacts(text) {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email removed]")
    .replace(/(\+\d{1,3}[\s-]?)?(\(\d{3}\)|\b\d{3})[\s-]\d{3}[\s-]\d{4}\b/g, "[phone removed]")
    .replace(/(\+91[\s-]?|\b0)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, "[phone removed]")
    .replace(/\+\d{1,3}[\s-]?\d{7,12}\b/g, "[phone removed]");
}

// ---------- Rule-based checks (instant, no API needed) ----------
function ruleChecks(data) {
  const out = {};
  const wc = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

  const h = data.headline || "";
  out.headline = [
    h.length === 0 ? "Empty headline — this is prime real estate, don't leave it blank." : null,
    h.length > 220 ? "Over LinkedIn's 220 character limit, it will get cut off." : null,
    h.length > 0 && h.length < 40 ? "Quite short — you have room for more keywords." : null,
    h.length > 0 && !h.includes("|") ? "Consider using separators (|) to pack in multiple keywords." : null,
  ].filter(Boolean);

  const a = data.about || "";
  out.about = [
    a.length === 0 ? "Empty About section — recruiters skip profiles without one." : null,
    wc(a) > 0 && wc(a) < 50 ? "Under 50 words — too thin to tell a real story." : null,
    wc(a) > 300 ? "Over 300 words — trim it, most readers stop scrolling." : null,
    a.length > 0 && !/\d/.test(a) ? "No numbers found — quantify at least one achievement." : null,
  ].filter(Boolean);

  const e = data.experience || "";
  out.experience = [
    e.length === 0 ? "No experience listed — add internships, projects-as-experience, or leadership roles." : null,
    e.length > 0 && !/\d/.test(e) ? "No metrics — add numbers (%, users, time saved) to show impact." : null,
  ].filter(Boolean);

  const sk = data.skills || "";
  const skillCount = sk.split(",").map((s) => s.trim()).filter(Boolean).length;
  out.skills = [
    skillCount === 0 ? "No skills listed." : null,
    skillCount > 0 && skillCount < 5 ? "Fewer than 5 skills — add more relevant technical keywords." : null,
    skillCount > 20 ? "Over 20 skills — dilutes relevance, trim to your strongest ones." : null,
  ].filter(Boolean);

  const f = data.featured || "";
  out.featured = [
    f.length === 0 ? "No projects/featured items — this is where you prove you can build." : null,
    f.length > 0 && !/http/i.test(f) ? "No links detected — add live demo or GitHub links." : null,
  ].filter(Boolean);

  out.education = [data.education.length === 0 ? "Education section empty." : null].filter(Boolean);

  return out;
}

if (typeof module !== "undefined") module.exports = { escapeHtml, redactContacts, ruleChecks };
