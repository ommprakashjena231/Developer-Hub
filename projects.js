const express = require("express");
const { read, write, genId } = require("../lib/db");

const router = express.Router();

// GET all projects
router.get("/", (req, res) => {
  const db = read();
  res.json(db.projects);
});

// POST a new project
router.post("/", (req, res) => {
  const { title, description, tags, repoUrl, liveUrl, status } = req.body;
  if (!title || !title.trim()) {
    return res.status(400).json({ error: "title is required" });
  }
  const db = read();
  const project = {
    id: genId("p"),
    title: title.trim(),
    description: description || "",
    tags: Array.isArray(tags) ? tags : [],
    repoUrl: repoUrl || "",
    liveUrl: liveUrl || "",
    status: status || "in-progress",
    createdAt: new Date().toISOString(),
  };
  db.projects.unshift(project);
  write(db);
  res.status(201).json(project);
});

// PUT update a project
router.put("/:id", (req, res) => {
  const db = read();
  const idx = db.projects.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "project not found" });
  db.projects[idx] = { ...db.projects[idx], ...req.body, id: db.projects[idx].id };
  write(db);
  res.json(db.projects[idx]);
});

// DELETE a project
router.delete("/:id", (req, res) => {
  const db = read();
  const before = db.projects.length;
  db.projects = db.projects.filter((p) => p.id !== req.params.id);
  if (db.projects.length === before) {
    return res.status(404).json({ error: "project not found" });
  }
  write(db);
  res.status(204).end();
});

module.exports = router;
