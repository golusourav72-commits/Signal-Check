// Interactive layer for Signal Check. Loaded after script.js and uses its globals.
(() => {
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} },
  };

  // ---------- Scroll progress + reveal on scroll ----------
  addEventListener("scroll", () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    $("fxScroll").style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  }, { passive: true });

  if (!calm && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("fx-in"); io.unobserve(e.target); }
    }), { threshold: 0.08 });
    document.querySelectorAll(".fx-card, .fx-tile, .info-section, .reviews-section").forEach((el) => {
      el.classList.add("fx-reveal");
      io.observe(el);
    });
  }

  // ---------- Card spotlight follows the cursor ----------
  document.querySelectorAll(".fx-tile").forEach((tile) =>
    tile.addEventListener("pointermove", (e) => {
      const r = tile.getBoundingClientRect();
      tile.style.setProperty("--mx", `${e.clientX - r.left}px`);
      tile.style.setProperty("--my", `${e.clientY - r.top}px`);
    })
  );

  // ---------- Signal wave: noisy on the left, clean on the right; follows the cursor ----------
  const canvas = $("fxWave");
  const ctx = canvas.getContext("2d");
  let pointer = 0.5, t = 0, visible = true;
  canvas.parentElement.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    pointer = (e.clientX - r.left) / r.width;
  });
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.clearRect(0, 0, w, h);
    [["#3B82F6", 1, 0], ["#22D3A6", 0.6, 2]].forEach(([color, scale, shift]) => {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const p = x / w;
        const noise = Math.max(0, pointer - p) * (Math.sin(x * 0.19 + t * 3) + Math.sin(x * 0.31 - t * 5));
        const y = h * 0.91 + (Math.sin(x * 0.018 - t + shift) * 14 + noise * 9) * scale;
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    });
  }
  function loop() {
    if (visible) { t += 0.02; draw(); }
    requestAnimationFrame(loop);
  }
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);
  calm ? draw() : loop();

  // ---------- Headline tuner (runs fully in the browser) ----------
  const input = $("tunerInput");
  const checks = [
    ["Names a role", (s) => /developer|engineer|sde|analyst|designer|scientist|intern|manager|architect|consultant|marketer/i.test(s)],
    ["Lists two or more skills", (s) => (s.match(/java(script)?\b|python|c\+\+|react|node|express|mongo|sql|aws|azure|docker|kubernetes|figma|excel|machine learning|data structures|dsa|mern|html|css|typescript|flutter|android/gi) || []).length >= 2],
    ["Shows proof (a number, project or achievement)", (s) => /\d|built|founder|lead|winner|mentor|contributor|ambassador|published|shipped/i.test(s)],
    ["Easy to scan (uses | or •)", (s) => /[|•·]/.test(s)],
    ["40 to 220 characters", (s) => s.length >= 40 && s.length <= 220],
  ];
  function tune() {
    const text = input.value.trim();
    const passed = checks.map(([, test]) => text !== "" && test(text));
    const level = passed.filter(Boolean).length;
    const tone = !text ? "#8B96AB" : level >= 4 ? "#22D3A6" : level >= 2 ? "#F5A623" : "#F87171";
    $("tunerCard").style.setProperty("--fx-tone", tone);
    [...$("tunerSignal").children].forEach((bar, i) => bar.classList.toggle("on", i < level));
    $("tunerVerdict").textContent = !text ? "Waiting for signal..." : ["No signal yet", "Very weak", "Weak", "Getting there", "Strong", "Loud and clear"][level];
    $("tunerChecks").innerHTML = checks.map(([label], i) => `<li class="${passed[i] ? "ok" : ""}">${label}</li>`).join("");
  }
  input.addEventListener("input", tune);
  $("tunerUse").addEventListener("click", () => {
    const field = $("field-headline");
    if (!field || !input.value.trim()) return input.focus();
    field.value = input.value.trim();
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.closest("details").open = true;
    field.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  tune();

  // ---------- Roast mode ----------
  let level = "mild";
  document.querySelectorAll("#roastLevel button").forEach((b) =>
    b.addEventListener("click", () => {
      level = b.dataset.level;
      document.querySelectorAll("#roastLevel button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    })
  );
  function roastText() {
    const filled = (data) => Object.entries(data).filter(([, v]) => v.trim()).map(([k, v]) => `${k}: ${v}`);
    const lines = [...filled(profileData), ...filled(resumeData)];
    if (!lines.length && input.value.trim()) lines.push(`headline: ${input.value.trim()}`);
    return redactContacts(lines.join("\n")).slice(0, 4000);
  }
  function addLine(text, extra = "") {
    const div = document.createElement("div");
    div.className = `fx-line ${extra}`;
    div.textContent = text; // AI output is never inserted as HTML
    $("roastOutput").appendChild(div);
  }
  $("roastBtn").addEventListener("click", async () => {
    const btn = $("roastBtn");
    const out = $("roastOutput");
    const text = roastText();
    out.textContent = "";
    $("roastCopy").classList.add("hidden");
    if (!text) return addLine("Nothing to roast yet. Type a headline or fill in your profile first.");
    btn.disabled = true;
    btn.textContent = "Warming up...";
    try {
      const res = await apiFetch(`${BACKEND_URL}/api/roast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, level }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Server error (${res.status})`);
      body.lines.forEach((line) => addLine(line));
      if (body.fix) addLine(`How to recover: ${body.fix}`, "fx-fix");
      $("roastCopy").classList.remove("hidden");
    } catch (err) {
      addLine(`Couldn't roast you this time. ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = "Roast me";
    }
  });
  $("roastCopy").addEventListener("click", async () => {
    const text = [...$("roastOutput").children].map((c) => c.textContent).join("\n\n");
    try {
      await navigator.clipboard.writeText(`${text}\n\nRoasted by Signal Check: ${location.origin}`);
      $("roastCopy").textContent = "Copied";
    } catch {
      $("roastCopy").textContent = "Couldn't copy";
    }
    setTimeout(() => ($("roastCopy").textContent = "Copy roast"), 1500);
  });

  // ---------- Priority fixes become a checklist ----------
  const list = $("priorityList");
  const progress = document.createElement("div");
  progress.id = "fixProgress";
  progress.innerHTML = `<div class="progress-track"><div class="progress-fill"></div></div><div></div>`;
  list.before(progress);
  function updateFixes() {
    const items = [...list.children];
    const done = items.filter((li) => li.classList.contains("fx-done")).length;
    progress.querySelector(".progress-fill").style.width = `${items.length ? (done / items.length) * 100 : 0}%`;
    progress.lastChild.textContent = items.length && done === items.length
      ? "All fixes ticked. Update your profile and scan again."
      : `${done} of ${items.length} fixes done`;
  }
  new MutationObserver(() => {
    const saved = showingSample ? [] : store.get("signalCheckDone", []);
    [...list.children].forEach((li) => {
      if (li.querySelector("input")) return;
      const key = li.textContent.trim();
      const box = document.createElement("input");
      box.type = "checkbox";
      box.setAttribute("aria-label", "Mark this fix as done");
      box.checked = saved.includes(key);
      li.classList.toggle("fx-done", box.checked);
      box.addEventListener("change", () => {
        li.classList.toggle("fx-done", box.checked);
        if (!showingSample) {
          const next = store.get("signalCheckDone", []).filter((k) => k !== key);
          if (box.checked) next.push(key);
          store.set("signalCheckDone", next.slice(-50));
        }
        updateFixes();
      });
      li.prepend(box);
    });
    updateFixes();
  }).observe(list, { childList: true });

  // ---------- Score progress chart from scan history ----------
  const chart = document.createElement("div");
  chart.id = "fxChart";
  $("historyList").before(chart);
  function drawChart() {
    const scores = store.get("signalCheckHistory", []).map((h) => Number(h.score)).reverse();
    if (scores.length < 2) return (chart.innerHTML = "");
    const x = (i) => 24 + (i * 250) / (scores.length - 1);
    const y = (s) => 90 - s * 0.8;
    const points = scores.map((s, i) => `${x(i)},${y(s)}`).join(" ");
    chart.innerHTML = `<svg viewBox="0 0 290 100" role="img" aria-label="Scores over your last ${scores.length} scans">
      ${[0, 50, 100].map((s) => `<line x1="24" x2="274" y1="${y(s)}" y2="${y(s)}" stroke="#232B3D"/><text x="0" y="${y(s) + 3}">${s}</text>`).join("")}
      <polyline points="${points}" fill="none" stroke="#22D3A6" stroke-width="2"/>
      ${scores.map((s, i) => `<circle cx="${x(i)}" cy="${y(s)}" r="4" fill="#60A5FA"><title>${s}/100</title></circle>`).join("")}
    </svg>`;
  }
  new MutationObserver(drawChart).observe($("historyList"), { childList: true });
  drawChart();
})();