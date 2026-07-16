// ---------- utilities ----------
function toast(msg, isError) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.toggle("error", !!isError);
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2600);
}

function esc(str) {
  return (str || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function timeAgo(iso) {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString();
}

// ---------- tabs ----------
document.getElementById("tabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab-btn");
  if (!btn) return;
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
  document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById(`panel-${btn.dataset.tab}`).classList.add("active");
});

// ---------- hero growth grid ----------
async function renderHero() {
  try {
    const [projects, learning, practice] = await Promise.all([
      api.get("/api/projects"),
      api.get("/api/learning"),
      api.get("/api/practice"),
    ]);

    document.getElementById("stat-projects").textContent = projects.length;
    document.getElementById("stat-learning").textContent = learning.length;
    document.getElementById("stat-solved").textContent = practice.filter((p) => p.status === "solved").length;

    // Build a 98-day activity map from practice + learning updates
    const counts = {};
    const bump = (iso) => {
      if (!iso) return;
      const day = iso.slice(0, 10);
      counts[day] = (counts[day] || 0) + 1;
    };
    practice.forEach((p) => bump(p.solvedAt));
    learning.forEach((l) => bump(l.updatedAt));

    const grid = document.getElementById("growth-grid");
    grid.innerHTML = "";
    const today = new Date();
    for (let i = 97; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const n = counts[key] || 0;
      const level = n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4;
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.setAttribute("data-level", level);
      cell.title = `${key}: ${n} update${n === 1 ? "" : "s"}`;
      grid.appendChild(cell);
    }
  } catch (err) {
    console.error(err);
  }
}

// ==========================================================
// PROJECTS
// ==========================================================
async function loadProjects() {
  const list = document.getElementById("projects-list");
  list.innerHTML = `<div class="empty">loading...</div>`;
  try {
    const projects = await api.get("/api/projects");
    if (!projects.length) {
      list.innerHTML = `<div class="empty">no projects yet — add your first one above</div>`;
      return;
    }
    list.innerHTML = projects.map((p) => `
      <div class="card">
        <div class="meta">${esc(p.status)} · added ${timeAgo(p.createdAt)}</div>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.description)}</p>
        <div>${(p.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        <div style="margin-top:10px; display:flex; gap:14px; font-size:0.82rem;">
          ${p.repoUrl ? `<a href="${esc(p.repoUrl)}" target="_blank" rel="noopener">repo →</a>` : ""}
          ${p.liveUrl ? `<a href="${esc(p.liveUrl)}" target="_blank" rel="noopener">live →</a>` : ""}
        </div>
        <div style="margin-top:12px;"><button class="btn danger" data-del-project="${p.id}">delete</button></div>
      </div>
    `).join("");
  } catch (err) {
    list.innerHTML = `<div class="empty">could not load projects: ${esc(err.message)}</div>`;
  }
}

document.getElementById("proj-add-btn").addEventListener("click", async () => {
  const title = document.getElementById("proj-title").value.trim();
  if (!title) return toast("Title is required", true);
  const payload = {
    title,
    description: document.getElementById("proj-desc").value.trim(),
    tags: document.getElementById("proj-tags").value.split(",").map((t) => t.trim()).filter(Boolean),
    repoUrl: document.getElementById("proj-repo").value.trim(),
    liveUrl: document.getElementById("proj-live").value.trim(),
    status: document.getElementById("proj-status").value,
  };
  try {
    await api.post("/api/projects", payload);
    ["proj-title", "proj-desc", "proj-tags", "proj-repo", "proj-live"].forEach((id) => (document.getElementById(id).value = ""));
    toast("Project added");
    loadProjects();
    renderHero();
  } catch (err) {
    toast(err.message, true);
  }
});

document.getElementById("projects-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-del-project]");
  if (!btn) return;
  try {
    await api.del(`/api/projects/${btn.dataset.delProject}`);
    loadProjects();
    renderHero();
  } catch (err) {
    toast(err.message, true);
  }
});

// ==========================================================
// README GENERATOR
// ==========================================================
document.getElementById("rm-generate-btn").addEventListener("click", async () => {
  const payload = {
    projectName: document.getElementById("rm-name").value.trim() || "Untitled Project",
    license: document.getElementById("rm-license").value.trim() || "MIT",
    description: document.getElementById("rm-desc").value.trim(),
    techStack: document.getElementById("rm-stack").value.split(",").map((s) => s.trim()).filter(Boolean),
    features: document.getElementById("rm-features").value.split("\n").map((s) => s.trim()).filter(Boolean),
    installSteps: document.getElementById("rm-install").value.split("\n").map((s) => s.trim()).filter(Boolean),
    usageExample: document.getElementById("rm-usage").value.trim(),
    mode: "ai",
  };
  const out = document.getElementById("rm-output");
  out.textContent = "generating...";
  try {
    const result = await api.post("/api/readme/generate", payload);
    out.textContent = result.markdown;
    toast(result.mode === "ai" ? "README generated with Claude" : "README generated from template");
  } catch (err) {
    out.textContent = "// generation failed: " + err.message;
    toast(err.message, true);
  }
});

document.getElementById("rm-copy-btn").addEventListener("click", async () => {
  const text = document.getElementById("rm-output").textContent;
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied to clipboard");
  } catch {
    toast("Could not copy — select the text manually", true);
  }
});

// ==========================================================
// PRACTICE TRACKER
// ==========================================================
async function loadPractice() {
  const list = document.getElementById("practice-list");
  const statsCard = document.getElementById("pr-stats-card");
  list.innerHTML = `<div class="empty">loading...</div>`;
  try {
    const [log, stats] = await Promise.all([api.get("/api/practice"), api.get("/api/practice/stats")]);
    statsCard.innerHTML = `
      <h3>Stats</h3>
      <div class="stat-row">
        <div class="stat"><b>${stats.totalSolved}</b><span>solved</span></div>
        <div class="stat"><b>${stats.byDifficulty.easy}</b><span>easy</span></div>
        <div class="stat"><b>${stats.byDifficulty.medium}</b><span>medium</span></div>
        <div class="stat"><b>${stats.byDifficulty.hard}</b><span>hard</span></div>
        <div class="stat"><b>${stats.totalMinutes}</b><span>minutes</span></div>
      </div>`;
    if (!log.length) {
      list.innerHTML = `<div class="empty">no practice sessions logged yet</div>`;
      return;
    }
    list.innerHTML = log.map((c) => `
      <div class="card">
        <div class="meta">${esc(c.difficulty)} · ${esc(c.topic)} · ${c.attempts} attempt(s) · ${c.timeSpentMin}min</div>
        <h3>${esc(c.challenge)} <span class="tag" style="margin-left:8px;">${esc(c.status)}</span></h3>
        <div style="margin-top:10px;"><button class="btn danger" data-del-practice="${c.id}">delete</button></div>
      </div>
    `).join("");
  } catch (err) {
    list.innerHTML = `<div class="empty">could not load practice log: ${esc(err.message)}</div>`;
  }
}

document.getElementById("pr-add-btn").addEventListener("click", async () => {
  const challenge = document.getElementById("pr-challenge").value.trim();
  if (!challenge) return toast("Challenge name is required", true);
  const payload = {
    challenge,
    difficulty: document.getElementById("pr-difficulty").value,
    status: document.getElementById("pr-status").value,
    topic: document.getElementById("pr-topic").value.trim() || "general",
    attempts: Number(document.getElementById("pr-attempts").value) || 1,
    timeSpentMin: Number(document.getElementById("pr-time").value) || 0,
  };
  try {
    await api.post("/api/practice", payload);
    document.getElementById("pr-challenge").value = "";
    document.getElementById("pr-topic").value = "";
    toast("Session logged");
    loadPractice();
    renderHero();
  } catch (err) {
    toast(err.message, true);
  }
});

document.getElementById("practice-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-del-practice]");
  if (!btn) return;
  try {
    await api.del(`/api/practice/${btn.dataset.delPractice}`);
    loadPractice();
    renderHero();
  } catch (err) {
    toast(err.message, true);
  }
});

// ==========================================================
// LEARNING TRACKER
// ==========================================================
document.getElementById("ln-progress").addEventListener("input", (e) => {
  document.getElementById("ln-progress-val").textContent = e.target.value;
});

async function loadLearning() {
  const list = document.getElementById("learning-list");
  list.innerHTML = `<div class="empty">loading...</div>`;
  try {
    const items = await api.get("/api/learning");
    if (!items.length) {
      list.innerHTML = `<div class="empty">no learning topics tracked yet</div>`;
      return;
    }
    list.innerHTML = items.map((l) => `
      <div class="card">
        <div class="meta">${esc(l.category)} · ${esc(l.status)} · updated ${timeAgo(l.updatedAt)}</div>
        <h3>${esc(l.topic)}</h3>
        ${l.notes ? `<p>${esc(l.notes)}</p>` : ""}
        <div class="progress-bar"><div style="width:${l.progress}%"></div></div>
        <div style="margin-top:12px;"><button class="btn danger" data-del-learning="${l.id}">delete</button></div>
      </div>
    `).join("");
  } catch (err) {
    list.innerHTML = `<div class="empty">could not load learning items: ${esc(err.message)}</div>`;
  }
}

document.getElementById("ln-add-btn").addEventListener("click", async () => {
  const topic = document.getElementById("ln-topic").value.trim();
  if (!topic) return toast("Topic is required", true);
  const payload = {
    topic,
    category: document.getElementById("ln-category").value.trim() || "General",
    status: document.getElementById("ln-status").value,
    progress: Number(document.getElementById("ln-progress").value) || 0,
    notes: document.getElementById("ln-notes").value.trim(),
  };
  try {
    await api.post("/api/learning", payload);
    ["ln-topic", "ln-category", "ln-notes"].forEach((id) => (document.getElementById(id).value = ""));
    document.getElementById("ln-progress").value = 0;
    document.getElementById("ln-progress-val").textContent = "0";
    toast("Topic added");
    loadLearning();
    renderHero();
  } catch (err) {
    toast(err.message, true);
  }
});

document.getElementById("learning-list").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-del-learning]");
  if (!btn) return;
  try {
    await api.del(`/api/learning/${btn.dataset.delLearning}`);
    loadLearning();
    renderHero();
  } catch (err) {
    toast(err.message, true);
  }
});

// ==========================================================
// GITHUB CONNECTOR
// ==========================================================
async function loadGithub() {
  try {
    const { username } = await api.get("/api/github");
    if (username) {
      document.getElementById("gh-username").value = username;
      fetchGithubProfile(username);
    }
  } catch (err) {
    console.error(err);
  }
}

async function fetchGithubProfile(username) {
  const out = document.getElementById("github-output");
  out.innerHTML = `<div class="empty">loading GitHub data...</div>`;
  try {
    const { profile, repos } = await api.get(`/api/github/profile?username=${encodeURIComponent(username)}`);
    out.innerHTML = `
      <div class="card">
        <div style="display:flex; gap:16px; align-items:center;">
          <img src="${esc(profile.avatarUrl)}" alt="" width="64" height="64" style="border-radius:8px;" />
          <div>
            <h3 style="margin-bottom:2px;">${esc(profile.name || profile.login)}</h3>
            <div class="meta">@${esc(profile.login)} · ${profile.followers} followers · ${profile.publicRepos} public repos</div>
          </div>
        </div>
        ${profile.bio ? `<p style="margin-top:10px;">${esc(profile.bio)}</p>` : ""}
        <div style="margin-top:10px;"><a href="${esc(profile.htmlUrl)}" target="_blank" rel="noopener">view on GitHub →</a></div>
      </div>
      ${repos.map((r) => `
        <div class="card">
          <div class="meta">${esc(r.language || "—")} · ★ ${r.stars} · updated ${timeAgo(r.updatedAt)}</div>
          <h3><a href="${esc(r.htmlUrl)}" target="_blank" rel="noopener">${esc(r.name)}</a></h3>
          <p>${esc(r.description || "no description")}</p>
        </div>
      `).join("")}
    `;
  } catch (err) {
    out.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
  }
}

document.getElementById("gh-connect-btn").addEventListener("click", async () => {
  const username = document.getElementById("gh-username").value.trim();
  if (!username) return toast("Enter a GitHub username", true);
  try {
    await api.post("/api/github/connect", { username });
    toast(`Connected as ${username}`);
    fetchGithubProfile(username);
  } catch (err) {
    toast(err.message, true);
  }
});

// ==========================================================
// RESUME MANAGER
// ==========================================================
function renderResumePreview(r) {
  const preview = document.getElementById("rs-preview");
  const lines = [];
  lines.push(`# ${r.name || "Your Name"}`);
  if (r.title) lines.push(`**${r.title}**`);
  const contact = [r.email, r.location].filter(Boolean).join(" · ");
  if (contact) lines.push(contact);
  const links = [r.links?.github, r.links?.linkedin, r.links?.portfolio].filter(Boolean).join(" · ");
  if (links) lines.push(links);
  if (r.summary) lines.push(`\n## Summary\n${r.summary}`);
  if (r.skills?.length) lines.push(`\n## Skills\n${r.skills.join(", ")}`);
  if (r.experience?.length) {
    lines.push(`\n## Experience`);
    r.experience.forEach((e) => lines.push(`- ${e}`));
  }
  if (r.education?.length) {
    lines.push(`\n## Education`);
    r.education.forEach((e) => lines.push(`- ${e}`));
  }
  preview.textContent = lines.join("\n");
}

async function loadResume() {
  try {
    const r = await api.get("/api/resume");
    document.getElementById("rs-name").value = r.name || "";
    document.getElementById("rs-title").value = r.title || "";
    document.getElementById("rs-email").value = r.email || "";
    document.getElementById("rs-location").value = r.location || "";
    document.getElementById("rs-summary").value = r.summary || "";
    document.getElementById("rs-skills").value = (r.skills || []).join(", ");
    document.getElementById("rs-experience").value = (r.experience || []).join("\n");
    document.getElementById("rs-education").value = (r.education || []).join("\n");
    document.getElementById("rs-link-github").value = r.links?.github || "";
    document.getElementById("rs-link-linkedin").value = r.links?.linkedin || "";
    document.getElementById("rs-link-portfolio").value = r.links?.portfolio || "";
    renderResumePreview(r);
  } catch (err) {
    console.error(err);
  }
}

document.getElementById("rs-save-btn").addEventListener("click", async () => {
  const payload = {
    name: document.getElementById("rs-name").value.trim(),
    title: document.getElementById("rs-title").value.trim(),
    email: document.getElementById("rs-email").value.trim(),
    location: document.getElementById("rs-location").value.trim(),
    summary: document.getElementById("rs-summary").value.trim(),
    skills: document.getElementById("rs-skills").value.split(",").map((s) => s.trim()).filter(Boolean),
    experience: document.getElementById("rs-experience").value.split("\n").map((s) => s.trim()).filter(Boolean),
    education: document.getElementById("rs-education").value.split("\n").map((s) => s.trim()).filter(Boolean),
    links: {
      github: document.getElementById("rs-link-github").value.trim(),
      linkedin: document.getElementById("rs-link-linkedin").value.trim(),
      portfolio: document.getElementById("rs-link-portfolio").value.trim(),
    },
  };
  try {
    const saved = await api.put("/api/resume", payload);
    renderResumePreview(saved);
    toast("Resume saved");
  } catch (err) {
    toast(err.message, true);
  }
});

document.getElementById("rs-export-btn").addEventListener("click", () => {
  const text = document.getElementById("rs-preview").textContent;
  const blob = new Blob([text], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "resume.md";
  a.click();
  URL.revokeObjectURL(a.href);
});

// ---------- init ----------
renderHero();
loadProjects();
loadPractice();
loadLearning();
loadGithub();
loadResume();
