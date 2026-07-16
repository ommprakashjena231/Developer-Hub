const express = require("express");
const { read, write } = require("../lib/db");

const router = express.Router();

// GET resume
router.get("/", (req, res) => {
  const db = read();
  res.json(db.resume);
});

// PUT replace resume
router.put("/", (req, res) => {
  const db = read();
  db.resume = { ...db.resume, ...req.body };
  write(db);
  res.json(db.resume);
});

module.exports = router;
