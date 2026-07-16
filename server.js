require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const projectsRouter = require("./src/routes/projects");
const resumeRouter = require("./src/routes/resume");
const learningRouter = require("./src/routes/learning");
const practiceRouter = require("./src/routes/practice");
const githubRouter = require("./src/routes/github");
const readmeRouter = require("./src/routes/readme");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// API routes
app.use("/api/projects", projectsRouter);
app.use("/api/resume", resumeRouter);
app.use("/api/learning", learningRouter);
app.use("/api/practice", practiceRouter);
app.use("/api/github", githubRouter);
app.use("/api/readme", readmeRouter);

app.get("/api/health", (req, res) => res.json({ ok: true }));

// Static frontend
app.use(express.static(path.join(__dirname, "public")));
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`DevHub running at http://localhost:${PORT}`);
});
