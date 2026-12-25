// ---------- Config ----------
const ICONS = {
  type: "fa-solid fa-heading",
  user: "fa-solid fa-user",
  briefcase: "fa-solid fa-briefcase",
  cap: "fa-solid fa-graduation-cap",
  bolt: "fa-solid fa-bolt",
  folder: "fa-solid fa-folder-open",
};

const BACKEND_URL = ""; // change to your deployed backend URL in production
const SITE_HOST = "linkedin-profile-analysis-mpnp.onrender.com";
const SITE_URL = `https://${SITE_HOST}`;
const MIN_REVIEWS_TO_SHOW = 3;

const EXAMPLE_PROFILE = {
  headline: "Aspiring SDE | DSA & System Design | MERN Stack | Building CoreDevs India",
  about: "Second-year Computer Science student focused on backend engineering and data structures. I've built and deployed 3 full-stack projects including a real-time multiplayer chess platform (MERN + Socket.io) and a LinkedIn profile scoring tool powered by the Gemini API. Currently solving DSA problems daily following a structured 24-week plan, and leading a 200+ member developer community across multiple colleges. Looking for SDE internship opportunities where I can contribute to real production systems.",
  experience: "Full Stack Development Intern — Built and shipped REST APIs used by 500+ users, reduced average response time by 30% through query optimization, and integrated a third-party payment gateway end-to-end.",
  education: "B.Tech, Computer Science & Engineering, HPTU Hamirpur (2025–2029)",
  skills: "C++, JavaScript, React, Node.js, Express, MongoDB, Git, REST APIs, Socket.io, Data Structures & Algorithms",
  featured: "Signal Check — LinkedIn profile scorer (Node.js, Gemini API) — github.com/example/signal-check\nReal-time Multiplayer Chess Platform (MERN, Socket.io) — github.com/example/chess-app",
};

const EXAMPLE_RESUME = {
  summary: "Second-year Computer Science student with hands-on full-stack development experience, seeking SDE internship opportunities to build scalable, production-grade applications.",
  experience: "Full Stack Development Intern, NoviTech R&D — Built and shipped REST APIs used by 500+ users; reduced average response time by 30% through query optimization.",
  projects: "Signal Check — AI-powered career profile scorer (Node.js, Express, Gemini API). Real-time Multiplayer Chess Platform (MERN, Socket.io).",
  education: "B.Tech, Computer Science & Engineering, HPTU Hamirpur (2025–2029)",
  skills: "C++, JavaScript, React, Node.js, Express, MongoDB, Git, REST APIs, Data Structures & Algorithms",
};
const EXAMPLE_GITHUB_USERNAME = "golusourav72-commits";

let RUBRIC = null;
let profileData = {};
let resumeData = {};
let githubResult = null;
let lastResult = null; // combined result across all filled pillars
let showingSample = false;

// ---------- Sample report (made-up data, runs fully in the browser) ----------
const SAMPLE_PROFILE = {
  headline: "Computer Science Student | Java | Web Development",
  about: "I am a computer science student who likes building web apps and learning new things. Looking for internships.",
  experience: "Web Development Intern. Worked on the company website and fixed bugs.",
  education: "B.Tech, Computer Science & Engineering (2025–2029)",
  skills: "Java, HTML, CSS, JavaScript, Git",
  featured: "Library management system, a college mini project.",
};

const sec = (score, issue, strength, rewrite = null) => ({
  score,
  issues: issue ? [issue] : [],
  strengths: strength ? [strength] : [],
  rewrite_suggestion: rewrite,
});

const SAMPLE_RESULT = {
  linkedin: {
    overall_score: 5.8,
    top_3_priority_fixes: [
      "Add measurable results to your internship, such as pages shipped or bugs fixed.",
      "Rewrite the headline to name your target role and strongest stack.",
      "Add GitHub or live demo links to your projects.",
    ],
    sections: {
      headline: sec(6, "Does not name a target role.", "Lists a core language.", "Aspiring SDE | Java & JavaScript | Building web apps"),
      about: sec(5, "Too short and general.", "States that you want an internship."),
      experience: sec(5, "No numbers or specific contribution.", "Shows real internship exposure."),
      education: sec(8, null, "Degree and years are clear."),
      skills: sec(6.5, "Missing data structures and a backend framework.", "Relevant web basics."),
      featured: sec(4, "No links or tech stack.", "Mentions a project."),
    },
  },
  resume: {
    overall_score: 6.2,
    top_3_priority_fixes: [
      "Start each bullet with an action verb and end it with a result.",
      "Name the tech stack for every project.",
      "Replace the general summary with one aimed at SDE internships.",
    ],
    sections: {
      summary: sec(5.5, "Could apply to any student.", null),
      experience: sec(6, "Duties are listed without outcomes.", "Internship is included."),
      projects: sec(5.5, "No stack or links.", "Has a complete project."),
      education: sec(8, null, "Clear and complete."),
      skills: sec(6.5, "No databases listed.", "Easy to scan."),
    },
  },
  github: {
    score: 6,
    publicRepos: 5,
    followers: 4,
    topLanguages: ["Java", "JavaScript", "HTML"],
    issues: ["Many repos are missing descriptions. Add a one-line summary to each."],
    strengths: ["Active with commits in the last 90 days."],
  },
};

function showSampleReport() {
  document.getElementById("targetRoleSelect").value = "sde";
  document.getElementById("resultsEmpty").classList.add("hidden");
  document.getElementById("formError").textContent = "";
  renderCombinedResults(SAMPLE_RESULT, true);
  document.querySelector(".results-panel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function hideSampleReport() {
  if (!showingSample) return;
  showingSample = false;
  lastResult = null;
  githubResult = null;
  ["sampleBanner", "resultsContent", "breakdown"].forEach((id) => document.getElementById(id).classList.add("hidden"));
  document.getElementById("resultsEmpty").classList.remove("hidden");
}

// ---------- "Server is waking up" notice for slow requests ----------
let slowRequests = 0;
async function apiFetch(url, options) {
  let slow = false;
  const timer = setTimeout(() => {
    slow = true;
    slowRequests++;
    document.getElementById("wakeNotice").classList.remove("hidden");
  }, 8000);
  try {
    return await fetch(url, options);
  } finally {
    clearTimeout(timer);
    if (slow && --slowRequests === 0) document.getElementById("wakeNotice").classList.add("hidden");
  }
}

// ---------- Init ----------
async function init() {
  const res = await fetch("/rubric.json");
  RUBRIC = await res.json();

  RUBRIC.sections.forEach((s) => (profileData[s.key] = ""));
  RUBRIC.resumeSections.forEach((s) => (resumeData[s.key] = ""));
  renderForm();
  renderResumeForm();
  renderRoleOptions();
  bindEvents();
  renderScanHistory();
  setupStarPicker();
  trackVisit();
  loadStats();
  loadReviews();
}

// ---------- Populate the target-role dropdown from rubric.json ----------
function renderRoleOptions() {
  const select = document.getElementById("targetRoleSelect");
  const roles = RUBRIC.targetRoles || [{ key: "sde", label: "Software Development (SDE)" }];
  select.innerHTML = roles.map((r) => `<option value="${r.key}">${r.label}</option>`).join("");
  select.addEventListener("change", () => {
    if (lastResult) renderAtsMatch(); // live-update the match if results are already showing
  });
}

function getSelectedRole() {
  const select = document.getElementById("targetRoleSelect");
  return select ? select.value : "sde";
}

// ---------- Render form fields from rubric.json ----------
function renderForm() {
  const form = document.getElementById("profileForm");
  form.innerHTML = "";

  RUBRIC.sections.forEach((section) => {
    const field = document.createElement("div");
    field.className = "field";

    const label = document.createElement("label");
    label.className = "field-label";
    label.innerHTML = `<i class="${ICONS[section.icon]}"></i> ${section.label}`;

    const input = section.multiline
      ? document.createElement("textarea")
      : document.createElement("input");

    if (section.multiline) input.rows = 3;
    input.placeholder = section.placeholder;
    input.id = `field-${section.key}`;
    input.value = profileData[section.key] || "";

    const counter = document.createElement("div");
    counter.className = "field-counter";
    counter.id = `counter-${section.key}`;

    const updateCounter = () => updateFieldCounter(section, input.value, counter);
    updateCounter();

    input.addEventListener("input", (e) => {
      profileData[section.key] = e.target.value;
      updateCounter();
      updateRunButtonState();
    });

    field.appendChild(label);
    field.appendChild(input);
    field.appendChild(counter);
    form.appendChild(field);
  });

  updateProgress();
}

// ---------- Live char/word counter, driven by rubric limits ----------
function updateFieldCounter(section, value, el) {
  const trimmed = value.trim();

  if (section.key === "skills") {
    const count = trimmed ? trimmed.split(",").map((s) => s.trim()).filter(Boolean).length : 0;
    el.textContent = `${count} skill${count === 1 ? "" : "s"}`;
    el.classList.toggle(
      "field-counter-warn",
      count > 0 && (count < (section.minSkillsWarning || 0) || count > (section.maxSkillsWarning || Infinity))
    );
    return;
  }

  if (typeof section.maxChars === "number") {
    const len = value.length;
    el.textContent = `${len}/${section.maxChars} characters`;
    el.classList.toggle("field-counter-warn", len > section.maxChars || (len > 0 && len < (section.minCharsWarning || 0)));
    return;
  }

  if (section.minWordsWarning || section.maxWordsWarning) {
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    el.textContent = `${words} words`;
    el.classList.toggle(
      "field-counter-warn",
      words > 0 && (words < (section.minWordsWarning || 0) || words > (section.maxWordsWarning || Infinity))
    );
    return;
  }

  el.textContent = trimmed ? `${trimmed.split(/\s+/).length} words` : "";
}

// ---------- Render resume form fields from rubric.json's resumeSections ----------
function renderResumeForm() {
  const form = document.getElementById("resumeForm");
  form.innerHTML = "";

  RUBRIC.resumeSections.forEach((section) => {
    const field = document.createElement("div");
    field.className = "field";

    const label = document.createElement("label");
    label.className = "field-label";
    label.innerHTML = `<i class="${ICONS[section.icon]}"></i> ${section.label}`;

    const input = section.multiline ? document.createElement("textarea") : document.createElement("input");
    if (section.multiline) input.rows = 3;
    input.placeholder = section.placeholder;
    input.id = `resume-field-${section.key}`;
    input.value = resumeData[section.key] || "";

    const counter = document.createElement("div");
    counter.className = "field-counter";
    counter.id = `resume-counter-${section.key}`;

    const updateCounter = () => updateFieldCounter(section, input.value, counter);
    updateCounter();

    input.addEventListener("input", (e) => {
      resumeData[section.key] = e.target.value;
      updateCounter();
      updateRunButtonState();
    });

    field.appendChild(label);
    field.appendChild(input);
    field.appendChild(counter);
    form.appendChild(field);
  });

  updateResumeProgress();
}

function updateResumeProgress() {
  const total = RUBRIC.resumeSections.length;
  const filled = Object.values(resumeData).filter((v) => v.trim().length > 0).length;
  const pct = total ? Math.round((filled / total) * 100) : 0;

  document.getElementById("resumeProgressFill").style.width = `${pct}%`;
  document.getElementById("resumeProgressLabel").textContent = `${filled}/${total} sections filled`;
}

// ---------- Sidebar progress indicator ----------
function updateProgress() {
  const total = RUBRIC.sections.length;
  const filled = Object.values(profileData).filter((v) => v.trim().length > 0).length;
  const pct = total ? Math.round((filled / total) * 100) : 0;

  document.getElementById("progressFill").style.width = `${pct}%`;
  document.getElementById("progressLabel").textContent = `${filled}/${total} sections filled`;
}

function updateRunButtonState() {
  const linkedinFilled = Object.values(profileData).some((v) => v.trim().length > 0);
  const resumeFilled = Object.values(resumeData).some((v) => v.trim().length > 0);
  const githubFilled = (document.getElementById("githubUsernameInput")?.value || "").trim().length > 0;
  document.getElementById("runScanBtn").disabled = !(linkedinFilled || resumeFilled || githubFilled);
  updateProgress();
  updateResumeProgress();
}

function bandColor(score0to10) {
  if (score0to10 >= 7.5) return "#22D3A6";
  if (score0to10 >= 5) return "#F5A623";
  return "#F87171";
}

function qualityLabel(score0to10) {
  if (score0to10 >= 9) return "Perfect";
  if (score0to10 >= 7.5) return "Great";
  if (score0to10 >= 6) return "Very Good";
  if (score0to10 >= 5) return "Good";
  return "Needs Work";
}

// ---------- Shared PDF text extraction ----------
async function extractPdfText(file) {
  const pdfjsLib = window["pdfjs-dist/build/pdf"] || window.pdfjsLib;
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  const buf = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buf }).promise;
  let rawText = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    rawText += content.items.map((it) => it.str).join(" ") + "\n";
  }
  return redactContacts(rawText).slice(0, 6000);
}

// ---------- Resume file reading: PDF, Word, text or image ----------
async function extractResumeText(file, ext) {
  if (ext === "pdf") return extractPdfText(file);
  const text =
    ext === "docx"
      ? (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value
      : await file.text();
  return redactContacts(text).slice(0, 6000);
}

// Shrinks the image and converts it to JPEG so the request stays under the server's 2MB limit
async function imageToBase64(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // transparent PNGs would otherwise turn black
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}

// ---------- PDF upload + parse: LinkedIn ----------
async function handlePdfUpload(file) {
  const uploadTitle = document.getElementById("uploadTitle");
  uploadTitle.textContent = "Parsing your PDF...";
  document.getElementById("formError").textContent = "";

  try {
    const rawText = await extractPdfText(file);
    const res = await apiFetch(`${BACKEND_URL}/api/parse-pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawText, mode: "linkedin" }),
    });
    if (!res.ok) throw new Error("Backend error");
    const parsed = await res.json();

    RUBRIC.sections.forEach((s) => {
      profileData[s.key] = parsed[s.key] || "";
    });
    renderForm();
    updateRunButtonState();
    uploadTitle.textContent = `Loaded: ${file.name}`;
  } catch (err) {
    uploadTitle.textContent = "Upload LinkedIn PDF export";
    document.getElementById("formError").textContent =
      "Couldn't parse that PDF. Make sure your backend server is running, or fill sections in manually below.";
  }
}

// ---------- PDF upload + parse: Resume ----------
async function handleResumePdfUpload(file) {
  const uploadTitle = document.getElementById("resumeUploadTitle");
  uploadTitle.textContent = "Parsing your resume...";
  document.getElementById("formError").textContent = "";

  try {
    const ext = file.name.split(".").pop().toLowerCase();
    let payload;
    if (["jpg", "jpeg", "png", "webp"].includes(ext)) {
      payload = { image: await imageToBase64(file) };
    } else if (["pdf", "docx", "txt"].includes(ext)) {
      const rawText = await extractResumeText(file, ext);
      if (!rawText.trim()) throw new Error("No text found. If it's a scanned resume, upload it as an image.");
      payload = { rawText };
    } else {
      throw new Error("Use a PDF, DOCX, TXT, JPG, PNG or WebP file.");
    }
    const res = await apiFetch(`${BACKEND_URL}/api/parse-pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, mode: "resume" }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `Server error (${res.status})`);
    }
    const parsed = await res.json();

    RUBRIC.resumeSections.forEach((s) => {
      resumeData[s.key] = parsed[s.key] || "";
    });
    renderResumeForm();
    updateRunButtonState();
    uploadTitle.textContent = `Loaded: ${file.name}`;
  } catch (err) {
    uploadTitle.textContent = "Upload resume";
    document.getElementById("formError").textContent =
      `Couldn't read that resume. ${err.message}`;
  }
}

// ---------- Run full scan across all filled-in pillars ----------
async function runFullScan() {
  const btn = document.getElementById("runScanBtn");
  const errorEl = document.getElementById("formError");
  btn.disabled = true;
  btn.textContent = "Scanning...";
  errorEl.textContent = "";
  hideSampleReport();
  document.getElementById("resultsActions").classList.add("hidden");

  document.getElementById("resultsEmpty").classList.add("hidden");
  document.getElementById("resultsContent").classList.add("hidden");
  document.getElementById("resultsLoading").classList.remove("hidden");
  document.getElementById("breakdown").classList.add("hidden");

  const targetRole = getSelectedRole();
  const linkedinFilled = Object.values(profileData).some((v) => v.trim().length > 0);
  const resumeFilled = Object.values(resumeData).some((v) => v.trim().length > 0);
  const githubUsername = (document.getElementById("githubUsernameInput")?.value || "").trim();

  const jobs = {};
  if (linkedinFilled) {
    jobs.linkedin = apiFetch(`${BACKEND_URL}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...profileData, targetRole }),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("linkedin analyze failed"))));
  }
  if (resumeFilled) {
    jobs.resume = apiFetch(`${BACKEND_URL}/api/analyze-resume`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...resumeData, targetRole }),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("resume analyze failed"))));
  }
  if (githubUsername) {
    jobs.github = apiFetch(`${BACKEND_URL}/api/github-score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: githubUsername }),
       }).then(async (r) => {
      if (r.ok) return r.json();
      const body = await r.json().catch(() => ({}));
      throw new Error(body.error || `GitHub scan failed (${r.status})`);
    });
  }
  const jdText = (document.getElementById("jdInput")?.value || "").trim();
  if (jdText && (linkedinFilled || resumeFilled)) {
    jobs.jd = apiFetch(`${BACKEND_URL}/api/jd-match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobDescription: jdText, profileText: getCombinedProfileText() }),
    }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("jd match failed"))));
  }

  try {
    const keys = Object.keys(jobs);
    const settled = await Promise.allSettled(Object.values(jobs));
    const pillars = {};
    let anySucceeded = false;
    settled.forEach((s, i) => {
      if (s.status === "fulfilled") {
        pillars[keys[i]] = s.value;
        anySucceeded = true;
      } else {
        pillars[keys[i]] = null;
      }
    });
    settled.forEach((s, i) => {
      if (s.status === "fulfilled") {
        pillars[keys[i]] = s.value;
        anySucceeded = true;
      } else {
        pillars[keys[i]] = null;
      }
    });
    if (anySucceeded && typeof gtag === "function") gtag("event", "analysis_completed"); // new line

    if (!anySucceeded) throw new Error(settled[0]?.reason?.message || "Nothing to scan");
    renderCombinedResults(pillars);
    trackScan(Object.keys(pillars).filter((k) => k !== "jd" && pillars[k]));
  } catch (err) {
    errorEl.textContent = `Scan failed: ${err.message}`;
    document.getElementById("resultsLoading").classList.add("hidden");
    document.getElementById("resultsEmpty").classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.textContent = "Run Full Scan";
  }
}

// ---------- Render combined results across all scanned pillars ----------
function renderCombinedResults(pillars, isSample = false) {
  showingSample = isSample;
  document.getElementById("sampleBanner").classList.toggle("hidden", !isSample);
  lastResult = pillars;
  githubResult = pillars.github || null;
  document.getElementById("resultsLoading").classList.add("hidden");
  const resultsContent = document.getElementById("resultsContent");
  resultsContent.classList.remove("hidden");
  resultsContent.classList.remove("fade-in");
  void resultsContent.offsetWidth; // restart animation on repeated scans
  resultsContent.classList.add("fade-in");
  // Copy / share / download are for real scans only
  document.getElementById("resultsActions").classList.toggle("hidden", isSample);

  const weights = RUBRIC.pillarWeights || { linkedin: 0.4, resume: 0.4, github: 0.2 };
  const scoreOf = { linkedin: pillars.linkedin?.overall_score, resume: pillars.resume?.overall_score, github: pillars.github?.score };

  let weightedSum = 0;
  let totalWeight = 0;
  Object.keys(scoreOf).forEach((p) => {
    if (typeof scoreOf[p] === "number") {
      weightedSum += scoreOf[p] * (weights[p] || 0);
      totalWeight += weights[p] || 0;
    }
  });
  const rawScore = totalWeight ? weightedSum / totalWeight : 0; // 0–10 scale
  const score = rawScore * 10; // scale to /100 for display
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const circumference = 2 * Math.PI * 90; // r=90

  document.getElementById("gaugeArc").setAttribute("stroke-dasharray", `${pct * circumference} ${circumference}`);
  animateScoreCountUp(Math.round(score));
  renderScoreStatus(rawScore);
  renderPillarBadges(pillars, scoreOf);

  // ---- Combined priority fixes (round-robin across pillars) ----
  const perPillarFixes = [
    (pillars.linkedin?.top_3_priority_fixes || []).map((f) => ({ tag: "LinkedIn", text: f })),
    (pillars.resume?.top_3_priority_fixes || []).map((f) => ({ tag: "Resume", text: f })),
    (pillars.github?.issues || []).map((f) => ({ tag: "GitHub", text: f })),
  ];
  const combinedFixes = [];
  let round = 0;
  while (combinedFixes.length < 6 && perPillarFixes.some((arr) => arr[round])) {
    perPillarFixes.forEach((arr) => {
      if (arr[round] && combinedFixes.length < 6) combinedFixes.push(arr[round]);
    });
    round++;
  }

  const priorityList = document.getElementById("priorityList");
  priorityList.innerHTML = "";
  combinedFixes.forEach((fix, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<span class="pillar-tag">${fix.tag}</span> ${escapeHtml(fix.text)}`;
    li.style.animationDelay = `${i * 0.1}s`;
    li.classList.add("fade-in-item");
    priorityList.appendChild(li);
  });

  // ---- Breakdown grid: accumulate cards from every scanned pillar ----
  document.getElementById("breakdownGrid").innerHTML = "";
  if (pillars.linkedin) appendBreakdownCards("LinkedIn", "fa-brands fa-linkedin", RUBRIC.sections, pillars.linkedin.sections || {}, ruleChecks(isSample ? SAMPLE_PROFILE : profileData));
  if (pillars.resume) appendBreakdownCards("Resume", "fa-solid fa-file-lines", RUBRIC.resumeSections, pillars.resume.sections || {}, null);
  if (pillars.github) appendGithubCard(pillars.github);

  renderAtsMatch();
  renderJdMatch(pillars.jd || null);
  if (!isSample) saveScanToHistory(Math.round(score));
}

// ---------- Pillar sub-score badges above the combined gauge ----------
function renderPillarBadges(pillars, scoreOf) {
  const wrap = document.getElementById("pillarBadges");
  const defs = [
    { key: "linkedin", label: "LinkedIn", icon: "fa-brands fa-linkedin" },
    { key: "resume", label: "Resume", icon: "fa-solid fa-file-lines" },
    { key: "github", label: "GitHub", icon: "fa-brands fa-github" },
  ];

  wrap.innerHTML = defs
    .map((d) => {
      const has = pillars[d.key] && typeof scoreOf[d.key] === "number";
      const val = has ? Math.round(scoreOf[d.key] * 10) : null;
      return `<div class="pillar-badge ${has ? "" : "pillar-badge-empty"}">
        <i class="${d.icon}"></i>
        <span class="pillar-badge-label">${d.label}</span>
        <span class="pillar-badge-score">${has ? val + "/100" : "—"}</span>
      </div>`;
    })
    .join("");
}

// ---------- Status label + star rating under the ring ----------
function renderScoreStatus(rawScore) {
  const labelEl = document.getElementById("gaugeStatusLabel");
  const starsEl = document.getElementById("gaugeStars");

  let label, color;
  if (rawScore >= 8.5) {
    label = "Excellent! 🎉";
    color = "var(--green)";
  } else if (rawScore >= 7) {
    label = "Strong Profile";
    color = "var(--green)";
  } else if (rawScore >= 5) {
    label = "Good, Needs Polish";
    color = "var(--gold)";
  } else {
    label = "Needs Work";
    color = "var(--red)";
  }

  labelEl.textContent = label;
  labelEl.style.color = color;

  const filledStars = Math.max(0, Math.min(5, Math.round(rawScore / 2)));
  starsEl.innerHTML = Array.from({ length: 5 }, (_, i) =>
    i < filledStars ? `<i class="fa-solid fa-star"></i>` : `<i class="fa-solid fa-star star-empty"></i>`
  ).join("");
}

// ---------- Animate the gauge number counting up ----------
function animateScoreCountUp(target) {
  const el = document.getElementById("gaugeScore");
  const duration = 700;
  const start = performance.now();

  function tick(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(target * eased);
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// ---------- ATS keyword match, using rubric.json's targetRoleKeywords ----------
function getCombinedProfileText() {
  if (showingSample) return [...Object.values(SAMPLE_PROFILE), ...SAMPLE_RESULT.github.topLanguages].join(" ");
  return [...Object.values(profileData), ...Object.values(resumeData), ...(githubResult?.topLanguages || [])]
    .filter(Boolean)
    .join(" ");
}

function renderAtsMatch() {
  const roleKey = getSelectedRole();
  const roleMeta = (RUBRIC.targetRoles || []).find((r) => r.key === roleKey);
  const keywordSet = (RUBRIC.targetRoleKeywords && RUBRIC.targetRoleKeywords[roleKey]) || [];

  document.getElementById("atsRoleLabel").textContent = roleMeta ? roleMeta.label : "SDE Roles";

  if (!keywordSet.length) {
    document.getElementById("atsMatch").classList.add("hidden");
    return;
  }

  const combinedText = getCombinedProfileText().toLowerCase();
  const matched = keywordSet.filter((kw) => combinedText.includes(kw.toLowerCase()));
  const missing = keywordSet.filter((kw) => !matched.includes(kw));
  const pct = Math.round((matched.length / keywordSet.length) * 100);

  document.getElementById("atsMatch").classList.remove("hidden");
  document.getElementById("atsMatchFill").style.width = `${pct}%`;
  document.getElementById("atsMatchFill").style.background = pct >= 60 ? "#057642" : pct >= 35 ? "#C98A1E" : "#B0290D";
  document.getElementById("atsMatchPct").textContent = `${pct}% match`;

  const matchedEl = document.getElementById("atsMatched");
  matchedEl.innerHTML = matched.map((kw) => `<span class="chip chip-matched">${escapeHtml(kw)}</span>`).join("");

  const missingEl = document.getElementById("atsMissing");
  missingEl.innerHTML = missing.length
    ? missing.map((kw) => `<span class="chip chip-missing">${escapeHtml(kw)}</span>`).join("")
    : `<span class="chip chip-matched">All target keywords present 🎉</span>`;
}

// ---------- Job Description match (specific posting, separate from role ATS match) ----------
function renderJdMatch(jd) {
  const section = document.getElementById("jdMatch");
  if (!jd) {
    section.classList.add("hidden");
    return;
  }
  section.classList.remove("hidden");

  const pct = Math.round((jd.match_score || 0) * 10);
  document.getElementById("jdMatchFill").style.width = `${pct}%`;
  document.getElementById("jdMatchFill").style.background = pct >= 70 ? "#057642" : pct >= 40 ? "#C98A1E" : "#B0290D";
  document.getElementById("jdMatchPct").textContent = `${pct}% match`;

  document.getElementById("jdMatched").innerHTML = (jd.matched_keywords || [])
    .map((kw) => `<span class="chip chip-matched">${escapeHtml(kw)}</span>`)
    .join("");

  const missingEl = document.getElementById("jdMissing");
  missingEl.innerHTML = jd.missing_keywords?.length
    ? jd.missing_keywords.map((kw) => `<span class="chip chip-missing">${escapeHtml(kw)}</span>`).join("")
    : `<span class="chip chip-matched">Nothing missing — strong match 🎉</span>`;

  const fixesList = document.getElementById("jdTailoredList");
  fixesList.innerHTML = (jd.tailored_fixes || []).map((f) => `<li>${escapeHtml(f)}</li>`).join("");
}

// ---------- Scan history (stored locally in this browser) ----------
function saveScanToHistory(score) {
  const history = getScanHistory();
  history.unshift({ score, date: new Date().toISOString() });
  localStorage.setItem("signalCheckHistory", JSON.stringify(history.slice(0, 10)));
  renderScanHistory();
}

function getScanHistory() {
  try {
    return JSON.parse(localStorage.getItem("signalCheckHistory")) || [];
  } catch {
    return [];
  }
}

function renderScanHistory() {
  const history = getScanHistory();
  const listEl = document.getElementById("historyList");
  const panelEl = document.getElementById("historyPanel");

  if (!history.length) {
    panelEl.classList.add("hidden");
    return;
  }
  panelEl.classList.remove("hidden");

  listEl.innerHTML = history
    .map((h, i) => {
      const d = new Date(h.date);
      const label = d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
      const diff = i < history.length - 1 ? h.score - history[i + 1].score : null;
      const diffHtml =
        diff === null || diff === 0
          ? ""
          : diff > 0
          ? `<span class="history-diff history-diff-up">+${diff}</span>`
          : `<span class="history-diff history-diff-down">${diff}</span>`;
      return `<div class="history-row">
        <span class="history-score">${h.score}/100</span>
        <span class="history-date">${label}</span>
        ${diffHtml}
      </div>`;
    })
    .join("");
}

function appendBreakdownCards(pillarLabel, pillarIcon, sectionDefs, aiSections, flags) {
  const grid = document.getElementById("breakdownGrid");
  document.getElementById("breakdown").classList.remove("hidden");

  sectionDefs.forEach((section) => {
    const ai = aiSections[section.key] || {};
    const card = document.createElement("div");
    card.className = "section-card";

    const scoreColor = ai.score !== undefined ? bandColor(ai.score) : "#7C8798";
    const qualityWord = ai.score !== undefined ? qualityLabel(ai.score) : "";

    card.innerHTML = `
      <div class="section-card-head">
        <span class="section-card-title">
          <span class="section-icon-box"><i class="${ICONS[section.icon]}"></i></span>
          ${section.label} <span class="pillar-tag">${pillarLabel}</span>
        </span>
        ${ai.score !== undefined ? `<span class="section-card-score" style="color:${scoreColor}">${Math.round(ai.score * 10)}/100 <span class="quality-word">${qualityWord}</span></span>` : ""}
      </div>
      ${ai.score !== undefined ? `
        <div class="score-bar-track">
          <div class="score-bar-fill" style="width:${ai.score * 10}%; background:${scoreColor}"></div>
        </div>` : ""}
      ${flags?.[section.key]?.length ? `<ul class="flags-list">${flags[section.key].map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>` : ""}
      ${ai.issues?.length ? `<ul class="issues-list">${ai.issues.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>` : ""}
      ${ai.strengths?.length ? `<ul class="strengths-list">${ai.strengths.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>` : ""}
      ${ai.rewrite_suggestion ? `<div class="rewrite-box">Suggested rewrite: ${escapeHtml(ai.rewrite_suggestion)}</div>` : ""}
    `;
    grid.appendChild(card);
  });
}

function appendGithubCard(github) {
  const grid = document.getElementById("breakdownGrid");
  document.getElementById("breakdown").classList.remove("hidden");
  const scoreColor = bandColor(github.score);

  const card = document.createElement("div");
  card.className = "section-card";
  card.innerHTML = `
    <div class="section-card-head">
      <span class="section-card-title">
        <span class="section-icon-box"><i class="fa-brands fa-github"></i></span>
        Profile &amp; Activity <span class="pillar-tag">GitHub</span>
      </span>
      <span class="section-card-score" style="color:${scoreColor}">${Math.round(github.score * 10)}/100 <span class="quality-word">${qualityLabel(github.score)}</span></span>
    </div>
    <div class="score-bar-track"><div class="score-bar-fill" style="width:${github.score * 10}%; background:${scoreColor}"></div></div>
    <div class="field-hint" style="margin-bottom:8px;">${escapeHtml(github.publicRepos)} public repos · ${escapeHtml(github.followers)} followers · ${escapeHtml((github.topLanguages || []).join(", ") || "no languages detected")}</div>
    ${github.issues?.length ? `<ul class="issues-list">${github.issues.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>` : ""}
    ${github.strengths?.length ? `<ul class="strengths-list">${github.strengths.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>` : ""}
  `;
  grid.appendChild(card);
}

// ---------- Clear form ----------
function clearForm() {
  hideSampleReport();
  RUBRIC.sections.forEach((s) => (profileData[s.key] = ""));
  RUBRIC.resumeSections.forEach((s) => (resumeData[s.key] = ""));
  renderForm();
  renderResumeForm();
  document.getElementById("githubUsernameInput").value = "";
  document.getElementById("jdInput").value = "";
  updateRunButtonState();

  document.getElementById("uploadTitle").textContent = "Upload LinkedIn PDF export";
  document.getElementById("resumeUploadTitle").textContent = "Upload resume";
  document.getElementById("formError").textContent = "";
  document.getElementById("pdfInput").value = "";
  document.getElementById("resumePdfInput").value = "";

  lastResult = null;
  githubResult = null;
  document.getElementById("resultsContent").classList.add("hidden");
  document.getElementById("resultsLoading").classList.add("hidden");
  document.getElementById("resultsActions").classList.add("hidden");
  document.getElementById("resultsEmpty").classList.remove("hidden");
  document.getElementById("breakdown").classList.add("hidden");
  document.getElementById("atsMatch").classList.add("hidden");
  document.getElementById("jdMatch").classList.add("hidden");
}

// ---------- Load example profile ----------
function loadExample() {
  hideSampleReport();
  RUBRIC.sections.forEach((s) => (profileData[s.key] = EXAMPLE_PROFILE[s.key] || ""));
  RUBRIC.resumeSections.forEach((s) => (resumeData[s.key] = EXAMPLE_RESUME[s.key] || ""));
  document.getElementById("githubUsernameInput").value = EXAMPLE_GITHUB_USERNAME;
  renderForm();
  renderResumeForm();
  updateRunButtonState();
  document.getElementById("formError").textContent = "";
}

// ---------- Copy results to clipboard ----------
function copyResults() {
  if (!lastResult) return;
  const btn = document.getElementById("copyBtn");
  const original = btn.innerHTML;

  const gauge = document.getElementById("gaugeScore").textContent;
  let text = `Signal Check — Career Profile Report\nCombined Score: ${gauge}/100\n\n`;

  if (lastResult.linkedin) {
    text += `LinkedIn Score: ${Math.round((lastResult.linkedin.overall_score || 0) * 10)}/100\n`;
  }
  if (lastResult.resume) {
    text += `Resume Score: ${Math.round((lastResult.resume.overall_score || 0) * 10)}/100\n`;
  }
  if (lastResult.github) {
    text += `GitHub Score: ${Math.round((lastResult.github.score || 0) * 10)}/100\n`;
  }

  text += `\nPriority Fixes:\n`;
  document.querySelectorAll("#priorityList li").forEach((li, i) => {
    text += `${i + 1}. ${li.textContent}\n`;
  });

  text += `\nCheck your own score: ${SITE_URL}\n`;

  navigator.clipboard
    .writeText(text)
    .then(() => {
      btn.innerHTML = '<i class="fa-solid fa-check"></i> Copied';
      setTimeout(() => (btn.innerHTML = original), 1500);
    })
    .catch(() => {
      document.getElementById("formError").textContent = "Couldn't copy — try selecting the text manually.";
    });
}

// ---------- Download report as PDF ----------
function downloadReport() {
  if (!lastResult || showingSample || !window.jspdf) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const marginX = 14;
  const pageWidth = doc.internal.pageSize.getWidth() - marginX * 2;
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = 20;
  // Start a new page if the next block would run into the footer
  const ensureSpace = (needed) => {
    if (y + needed > pageHeight - 22) {
      doc.addPage();
      y = 20;
    }
  };

  doc.setFontSize(18);
  doc.text("Signal Check — Career Profile Report", marginX, y);
  y += 10;

  doc.setFontSize(13);
  doc.text(`Combined Score: ${document.getElementById("gaugeScore").textContent}/100`, marginX, y);
  y += 8;

  doc.setFontSize(10);
  if (lastResult.linkedin) doc.text(`  LinkedIn: ${Math.round((lastResult.linkedin.overall_score || 0) * 10)}/100`, marginX, (y += 6));
  if (lastResult.resume) doc.text(`  Resume: ${Math.round((lastResult.resume.overall_score || 0) * 10)}/100`, marginX, (y += 6));
  if (lastResult.github) doc.text(`  GitHub: ${Math.round((lastResult.github.score || 0) * 10)}/100`, marginX, (y += 6));
  y += 6;

  doc.setFontSize(14);
  doc.text("Priority Fixes", marginX, y);
  y += 8;
  doc.setFontSize(11);
  document.querySelectorAll("#priorityList li").forEach((li, i) => {
    const lines = doc.splitTextToSize(`${i + 1}. ${li.textContent}`, pageWidth);
    ensureSpace(lines.length * 6);
    doc.text(lines, marginX, y);
    y += lines.length * 6 + 2;
  });

  y += 6;
  ensureSpace(20);
  doc.setFontSize(14);
  doc.text("Section Scores", marginX, y);
  y += 8;
  doc.setFontSize(11);
  if (lastResult.linkedin) {
    RUBRIC.sections.forEach((s) => {
      const sec = (lastResult.linkedin.sections || {})[s.key];
      if (sec && sec.score !== undefined) {
        ensureSpace(7);
        doc.text(`[LinkedIn] ${s.label}: ${Math.round(sec.score * 10)}/100`, marginX, y);
        y += 7;
      }
    });
  }
  if (lastResult.resume) {
    RUBRIC.resumeSections.forEach((s) => {
      const sec = (lastResult.resume.sections || {})[s.key];
      if (sec && sec.score !== undefined) {
        ensureSpace(7);
        doc.text(`[Resume] ${s.label}: ${Math.round(sec.score * 10)}/100`, marginX, y);
        y += 7;
      }
    });
  }
  if (lastResult.github) {
    ensureSpace(7);
    doc.text(`[GitHub] Profile & Activity: ${Math.round((lastResult.github.score || 0) * 10)}/100`, marginX, y);
    y += 7;
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(200);
    doc.line(marginX, pageHeight - 16, marginX + pageWidth, pageHeight - 16);
    doc.setFontSize(10);
    doc.setTextColor(10, 102, 194);
    doc.textWithLink(`Signal Check | Get your score: ${SITE_HOST}`, marginX, pageHeight - 10, { url: SITE_URL });
  }

  doc.save("signal-check-career-report.pdf");
}

// ---------- Share result as a downloadable image card ----------
function shareResultAsImage() {
  if (!lastResult) return;

  const score = Number(document.getElementById("gaugeScore").textContent) || 0;
  const color = score >= 75 ? "#057642" : score >= 50 ? "#C98A1E" : "#B0290D";
  const W = 800,
    H = 500;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#0A2A4A");
  bgGrad.addColorStop(1, "#0A66C2");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Card
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, 40, 40, W - 80, H - 80, 20);
  ctx.fill();

  // Title
  ctx.fillStyle = "#1D2226";
  ctx.font = "700 30px Arial";
  ctx.fillText("Signal Check", 76, 100);
  ctx.font = "400 15px Arial";
  ctx.fillStyle = "#56687A";
  ctx.fillText("Career Profile Report", 76, 125);

  // Score circle
  ctx.beginPath();
  ctx.arc(160, 240, 80, 0, Math.PI * 2);
  ctx.strokeStyle = "#DCE1E6";
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(160, 240, 80, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * score) / 100);
  ctx.strokeStyle = color;
  ctx.lineWidth = 14;
  ctx.lineCap = "round";
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = "700 44px Arial";
  ctx.textAlign = "center";
  ctx.fillText(String(score), 160, 252);
  ctx.font = "400 13px Arial";
  ctx.fillStyle = "#56687A";
  ctx.fillText("/ 100", 160, 272);
  ctx.textAlign = "left";

  // Priority fixes
  ctx.fillStyle = "#1D2226";
  ctx.font = "700 16px Arial";
  ctx.fillText("Top Priority Fixes", 300, 175);

  ctx.font = "400 13px Arial";
  let y = 205;
  const shareFixes = [...document.querySelectorAll("#priorityList li")].slice(0, 3).map((li) => li.textContent);
  shareFixes.forEach((fix, i) => {
    const lines = wrapCanvasText(ctx, `${i + 1}. ${fix}`, 400);
    if (y + (lines.length - 1) * 20 > H - 105) return;
    lines.forEach((line) => {
      ctx.fillText(line, 300, y);
      y += 20;
    });
    y += 8;
  });

  ctx.font = "700 15px Arial";
  ctx.fillStyle = "#0A66C2";
  ctx.fillText("Signal Check | Get your free score:", 76, H - 80);
  ctx.font = "400 14px Arial";
  ctx.fillText(SITE_HOST, 76, H - 58);

  const link = document.createElement("a");
  link.download = "signal-check-result.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  words.forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  return lines;
}

// ---------- Event bindings ----------
// ---------- Usage stats strip ----------
async function loadStats() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/stats`);
    if (!res.ok) return;
    const stats = await res.json();
    const show = (id, visible) => document.getElementById(id).classList.toggle("hidden", !visible);
    const hasRating = stats.totalReviews >= MIN_REVIEWS_TO_SHOW && stats.avgRating !== null;
    if (hasRating) document.getElementById("statAvgRating").textContent = `${stats.avgRating}/5 (${stats.totalReviews} reviews)`;

    show("statRatingPill", hasRating);
   const hasScans = stats.totalScans >= 20;
if (hasScans) document.getElementById("statScans").textContent = `${stats.totalScans} scans run`;
show("statScansPill", hasScans);
const hasVisitors = stats.totalVisitors >= 20;
if (hasVisitors) document.getElementById("statVisitors").textContent = `${stats.totalVisitors} visitors`;
show("statVisitorsPill", hasVisitors);
show("statsStrip", hasRating || hasScans || hasVisitors);
  } catch (err) {
    // Stats are non-critical — fail silently
  }
}

// ---------- Track a completed scan (fire-and-forget, never blocks the UI) ----------
function trackScan(pillars) {
  fetch(`${BACKEND_URL}/api/track-scan`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pillars }),
  }).catch(() => {});
}

function trackVisit() {
  if (localStorage.getItem("sc_visited")) return;
  fetch(`${BACKEND_URL}/api/visit`, { method: "POST" })
    .then((res) => res.json())
    .then((data) => {
      if (data.tracked) localStorage.setItem("sc_visited", "1");
    })
    .catch(() => {});
}

// ---------- Feedback box ----------
document.getElementById("feedbackBtn").addEventListener("click", async () => {
  const box = document.getElementById("feedbackText");
  const status = document.getElementById("feedbackStatus");
  const comment = box.value.trim();

  if (!comment) {
    status.textContent = "Please write something first.";
    return;
  }

  status.textContent = "Sending...";
  try {
    const res = await fetch(`${BACKEND_URL}/api/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ comment }),
    });
    if (!res.ok) throw new Error("Request failed");
    box.value = "";
    status.textContent = "Thanks! Your feedback was saved.";
  } catch (err) {
    status.textContent = "Could not send. Please try again.";
  }
});
// ---------- Reviews ----------
async function loadReviews() {
  try {
    const res = await fetch(`${BACKEND_URL}/api/reviews`);
    if (!res.ok) return;
    const { reviews } = await res.json();
    const listEl = document.getElementById("reviewsList");
    const enough = Array.isArray(reviews) && reviews.length >= MIN_REVIEWS_TO_SHOW;
    listEl.classList.toggle("hidden", !enough);
    document.getElementById("reviewsTitle").textContent = enough ? "What people are saying" : "Used Signal Check? Leave a review";
    if (!enough) return;
    listEl.innerHTML = reviews
      .map((r) => {
        const stars = Array.from({ length: 5 }, (_, i) => (i < r.rating ? "★" : "☆")).join("");
        const date = new Date(r.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
        return `<div class="review-card">
          <div class="review-card-head">
            <span class="review-stars">${stars}</span>
            <span class="review-name">${escapeHtml(r.name)}</span>
            <span class="review-date">${date}</span>
          </div>
          <p class="review-comment">${escapeHtml(r.comment)}</p>
        </div>`;
      })
      .join("");
  } catch (err) {
    // Reviews are non-critical — fail silently
  }
}

let selectedRating = 0;
let otpVerifiedEmail = null;

function setupStarPicker() {
  const stars = document.querySelectorAll("#starPicker i");
  stars.forEach((star) => {
    star.addEventListener("click", () => {
      selectedRating = Number(star.dataset.value);
      stars.forEach((s) => {
        const val = Number(s.dataset.value);
        s.className = val <= selectedRating ? "fa-solid fa-star" : "fa-regular fa-star";
      });
    });
  });
}

function isGmailClient(email) {
  return /^[^\s@]+@gmail\.com$/i.test((email || "").trim());
}

// Any change to the email after verifying invalidates the verification
function resetOtpState() {
  otpVerifiedEmail = null;
  document.getElementById("otpRow").classList.add("hidden");
  document.getElementById("otpStatus").textContent = "";
  document.getElementById("otpInput").value = "";
  const submitBtn = document.getElementById("reviewSubmitBtn");
  submitBtn.disabled = true;
  submitBtn.textContent = "Submit Review (verify Gmail first)";
}

async function handleSendOtp() {
  const errorEl = document.getElementById("reviewError");
  const emailInput = document.getElementById("reviewEmail");
  const btn = document.getElementById("sendOtpBtn");
  const email = emailInput.value.trim();

  errorEl.textContent = "";
  if (!isGmailClient(email)) {
    errorEl.textContent = "Please enter a valid @gmail.com address.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Sending...";
  try {
    const res = await apiFetch(`${BACKEND_URL}/api/send-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to send code.");

    document.getElementById("otpRow").classList.remove("hidden");
    document.getElementById("otpStatus").textContent = "Code sent — check your Inbox and Spam folder.";
    btn.textContent = "Resend Code";
  } catch (err) {
    errorEl.textContent = err.message || "Couldn't send the code — try again.";
    btn.textContent = "Send Code";
  } finally {
    btn.disabled = false;
  }
}

async function handleVerifyOtp() {
  const errorEl = document.getElementById("reviewError");
  const statusEl = document.getElementById("otpStatus");
  const email = document.getElementById("reviewEmail").value.trim();
  const code = document.getElementById("otpInput").value.trim();
  const btn = document.getElementById("verifyOtpBtn");

  errorEl.textContent = "";
  if (!code) {
    errorEl.textContent = "Enter the 6-digit code from your email.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Verifying...";
  try {
    const res = await apiFetch(`${BACKEND_URL}/api/verify-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Verification failed.");

    otpVerifiedEmail = email.toLowerCase();
    statusEl.textContent = "✓ Verified";
    statusEl.classList.add("otp-status-verified");
    const submitBtn = document.getElementById("reviewSubmitBtn");
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Review";
  } catch (err) {
    errorEl.textContent = err.message || "Incorrect code — try again.";
  } finally {
    btn.disabled = false;
    btn.textContent = "Verify";
  }
}

async function submitReview(e) {
  e.preventDefault();
  const errorEl = document.getElementById("reviewError");
  const btn = document.getElementById("reviewSubmitBtn");
  const email = document.getElementById("reviewEmail").value.trim();
  const comment = document.getElementById("reviewComment").value.trim();

  if (!isGmailClient(email)) {
    errorEl.textContent = "A valid @gmail.com address is required.";
    return;
  }
  if (!otpVerifiedEmail || otpVerifiedEmail !== email.toLowerCase()) {
    errorEl.textContent = "Please verify this Gmail address with the code first.";
    return;
  }
  if (!selectedRating) {
    errorEl.textContent = "Please pick a star rating.";
    return;
  }
  if (!comment) {
    errorEl.textContent = "Please share a quick comment.";
    return;
  }

  errorEl.textContent = "";
  btn.disabled = true;
  btn.textContent = "Submitting...";

  try {
    const res = await apiFetch(`${BACKEND_URL}/api/reviews`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, rating: selectedRating, comment }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to submit review.");

    document.getElementById("reviewForm").reset();
    selectedRating = 0;
    document.querySelectorAll("#starPicker i").forEach((s) => (s.className = "fa-regular fa-star"));
    resetOtpState();
    await loadReviews();
    await loadStats();
  } catch (err) {
    errorEl.textContent = err.message || "Couldn't submit your review — please try again.";
  } finally {
    btn.disabled = false;
    btn.textContent = "Submit Review";
  }
}

function bindEvents() {
  document.getElementById("chooseFileBtn").addEventListener("click", () => {
    document.getElementById("pdfInput").click();
  });
  document.getElementById("pdfInput").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handlePdfUpload(file);
  });
  document.getElementById("chooseResumeBtn").addEventListener("click", () => {
    document.getElementById("resumePdfInput").click();
  });
  document.getElementById("resumePdfInput").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) handleResumePdfUpload(file);
    e.target.value = ""; // lets the same file be picked again
  });
  document.getElementById("githubUsernameInput").addEventListener("input", updateRunButtonState);
  document.getElementById("runScanBtn").addEventListener("click", runFullScan);
  document.getElementById("clearBtn").addEventListener("click", clearForm);
  document.getElementById("exampleBtn").addEventListener("click", loadExample);
  document.getElementById("sampleBtn").addEventListener("click", showSampleReport);
  // "Details" links open the privacy answer, not just scroll to it
  document.querySelectorAll('a[href="#privacy"]').forEach((a) =>
    a.addEventListener("click", () => (document.getElementById("privacy").open = true))
  );
  document.getElementById("copyBtn").addEventListener("click", copyResults);
  document.getElementById("downloadBtn").addEventListener("click", downloadReport);
  document.getElementById("shareBtn").addEventListener("click", shareResultAsImage);
  document.getElementById("reviewForm").addEventListener("submit", submitReview);
  document.getElementById("sendOtpBtn").addEventListener("click", handleSendOtp);
  document.getElementById("verifyOtpBtn").addEventListener("click", handleVerifyOtp);
  document.getElementById("reviewEmail").addEventListener("input", resetOtpState);
  // -------- PRIVATE FEEDBACK FUNCTIONALITY --------

const feedbackBtn = document.getElementById("sendFeedbackBtn");
const feedbackInput = document.getElementById("feedbackComment");
const feedbackStatus = document.getElementById("feedbackStatus");

if (feedbackBtn && feedbackInput && feedbackStatus) {

    feedbackBtn.addEventListener("click", async () => {

        const comment = feedbackInput.value.trim();

        // Validate feedback
        if (!comment) {
            feedbackStatus.textContent = "Please enter your feedback.";
            return;
        }

        // Disable button while sending
        feedbackBtn.disabled = true;
        feedbackBtn.textContent = "Sending...";

        try {

            const response = await fetch("/api/feedback", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ comment })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Failed to send feedback");
            }

            feedbackStatus.textContent =
                "Thank you! Your feedback has been saved.";

            feedbackInput.value = "";

        } catch (err) {

            console.error("Feedback error:", err);

            feedbackStatus.textContent =
                "Couldn't send feedback. Please try again.";

        } finally {

            feedbackBtn.disabled = false;
            feedbackBtn.textContent = "Send Feedback";

        }

    });

}
}

document.addEventListener("DOMContentLoaded", init);