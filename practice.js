const express = require("express");
const { read, write, genId } = require("../lib/db");

const router = express.Router();

router.get("/", (req, res) => {
  const db = read();
  res.json(db.practiceLog);
});

// simple aggregate stats: solved count, streak-ish info, by-difficulty breakdown
router.get("/stats", (req, res) => {
  const db = read();
  const log = db.practiceLog;
  const solved = log.filter((c) => c.status === "solved");
  const byDifficulty = { easy: 0, medium: 0, hard: 0 };
  solved.forEach((c) => {
    if (byDifficulty[c.difficulty] !== undefined) byDifficulty[c.difficulty]++;
  });
  res.json({
    totalLogged: log.length,
    totalSolved: solved.length,
    byDifficulty,
    totalMinutes: log.reduce((sum, c) => sum + (c.timeSpentMin || 0), 0),
  });
});

router.post("/", (req, res) => {
  const { challenge, difficulty, topic, status, attempts, timeSpentMin } = req.body;
  if (!challenge || !challenge.trim()) {
    return res.status(400).json({ error: "challenge is required" });
  }
  const db = read();
  const entry = {
    id: genId("c"),
    challenge: challenge.trim(),
    difficulty: difficulty || "easy",
    topic: topic || "general",
    status: status || "attempted",
    attempts: typeof attempts === "number" ? attempts : 1,
    timeSpentMin: typeof timeSpentMin === "number" ? timeSpentMin : 0,
    solvedAt: status === "solved" ? new Date().toISOString() : null,
  };
  db.practiceLog.unshift(entry);
  write(db);
  res.status(201).json(entry);
});

router.put("/:id", (req, res) => {
  const db = read();
  const idx = db.practiceLog.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "entry not found" });
  const updated = { ...db.practiceLog[idx], ...req.body, id: db.practiceLog[idx].id };
  if (req.body.status === "solved" && !db.practiceLog[idx].solvedAt) {
    updated.solvedAt = new Date().toISOString();
  }
  db.practiceLog[idx] = updated;
  write(db);
  res.json(db.practiceLog[idx]);
});

router.delete("/:id", (req, res) => {
  const db = read();
  const before = db.practiceLog.length;
  db.practiceLog = db.practiceLog.filter((c) => c.id !== req.params.id);
  if (db.practiceLog.length === before) {
    return res.status(404).json({ error: "entry not found" });
  }
  write(db);
  res.status(204).end();
});

module.exports = router;
