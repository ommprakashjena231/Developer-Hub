const express = require("express");
const fetch = require("node-fetch");
const { read, write } = require("../lib/db");

const router = express.Router();

function ghHeaders() {
  const headers = { "User-Agent": "devhub-app", Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

// GET currently connected username
router.get("/", (req, res) => {
  const db = read();
  res.json({ username: db.githubUsername || "" });
});

// POST connect a github username (just stores it — public data only, no OAuth needed)
router.post("/connect", async (req, res) => {
  const { username } = req.body;
  if (!username || !username.trim()) {
    return res.status(400).json({ error: "username is required" });
  }
  try {
    const profileRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
      headers: ghHeaders(),
    });
    if (!profileRes.ok) {
      return res.status(404).json({ error: `GitHub user "${username}" not found` });
    }
    const db = read();
    db.githubUsername = username.trim();
    write(db);
    const profile = await profileRes.json();
    res.json({ username: db.githubUsername, profile });
  } catch (err) {
    res.status(502).json({ error: "Could not reach GitHub API", detail: err.message });
  }
});

// GET profile + repos for the connected user (or ?username=... override)
router.get("/profile", async (req, res) => {
  const db = read();
  const username = req.query.username || db.githubUsername;
  if (!username) return res.status(400).json({ error: "no GitHub username connected yet" });

  try {
    const [profileRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers: ghHeaders() }),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=12`,
        { headers: ghHeaders() }
      ),
    ]);

    if (!profileRes.ok) {
      return res.status(profileRes.status).json({ error: "GitHub user not found" });
    }

    const profile = await profileRes.json();
    const repos = reposRes.ok ? await reposRes.json() : [];

    res.json({
      profile: {
        login: profile.login,
        name: profile.name,
        bio: profile.bio,
        avatarUrl: profile.avatar_url,
        followers: profile.followers,
        following: profile.following,
        publicRepos: profile.public_repos,
        htmlUrl: profile.html_url,
      },
      repos: repos.map((r) => ({
        name: r.name,
        description: r.description,
        htmlUrl: r.html_url,
        stars: r.stargazers_count,
        language: r.language,
        updatedAt: r.updated_at,
      })),
    });
  } catch (err) {
    res.status(502).json({ error: "Could not reach GitHub API", detail: err.message });
  }
});

module.exports = router;
