const express = require("express");
const { read, write, genId } = require("../lib/db");

const router = express.Router();

router.get("/", (req, res) => {
  const db = read();
  res.json(db.learningItems);
});

router.post("/", (req, res) => {
  const { topic, category, status, progress, notes } = req.body;
  if (!topic || !topic.trim()) {
    return res.status(400).json({ error: "topic is required" });
  }
  const db = read();
  const item = {
    id: genId("l"),
    topic: topic.trim(),
    category: category || "General",
    status: status || "not-started",
    progress: typeof progress === "number" ? progress : 0,
    notes: notes || "",
    updatedAt: new Date().toISOString(),
  };
  db.learningItems.unshift(item);
  write(db);
  res.status(201).json(item);
});

router.put("/:id", (req, res) => {
  const db = read();
  const idx = db.learningItems.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "learning item not found" });
  db.learningItems[idx] = {
    ...db.learningItems[idx],
    ...req.body,
    id: db.learningItems[idx].id,
    updatedAt: new Date().toISOString(),
  };
  write(db);
  res.json(db.learningItems[idx]);
});

router.delete("/:id", (req, res) => {
  const db = read();
  const before = db.learningItems.length;
  db.learningItems = db.learningItems.filter((i) => i.id !== req.params.id);
  if (db.learningItems.length === before) {
    return res.status(404).json({ error: "learning item not found" });
  }
  write(db);
  res.status(204).end();
});

module.exports = router;
