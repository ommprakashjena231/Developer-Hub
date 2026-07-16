const express = require("express");
const fetch = require("node-fetch");

const router = express.Router();

function buildTemplateReadme(data) {
  const {
    projectName = "My Project",
    description = "",
    techStack = [],
    features = [],
    installSteps = [],
    usageExample = "",
    license = "MIT",
  } = data;

  const badge = (label, value, color) =>
    `![${label}](https://img.shields.io/badge/${encodeURIComponent(label)}-${encodeURIComponent(
      value
    )}-${color})`;

  const stackBadges = techStack.map((t) => badge(t, "used", "1e90ff")).join(" ");

  const featuresBlock = features.length
    ? features.map((f) => `- ${f}`).join("\n")
    : "- _Add your key features here_";

  const installBlock = installSteps.length
    ? installSteps.map((s, i) => `${i + 1}. ${s}`).join("\n")
    : "1. `git clone <repo-url>`\n2. `cd project-folder`\n3. `npm install`";

  return `# ${projectName}

${stackBadges}

${description || "_A short, compelling one- or two-sentence description of what this project does and who it's for._"}

## Features

${featuresBlock}

## Tech Stack

${techStack.length ? techStack.join(", ") : "_List your languages, frameworks, and tools here._"}

## Getting Started

${installBlock}

## Usage

${usageExample ? "```\n" + usageExample + "\n```" : "```\n# example usage here\n```"}

## License

This project is licensed under the ${license} License.
`;
}

// POST /api/readme/generate  { mode: "template" | "ai", ...projectFields }
router.post("/generate", async (req, res) => {
  const { mode = "template", ...fields } = req.body;

  if (mode === "template" || !process.env.ANTHROPIC_API_KEY) {
    return res.json({ mode: "template", markdown: buildTemplateReadme(fields) });
  }

  // AI mode: ask Claude to write a more tailored README, using the template as a base/fallback.
  try {
    const prompt = `Write a polished, well-structured GitHub README.md in Markdown for this project. Use the details below; invent nothing that contradicts them, but you may improve the wording and add reasonable standard sections (badges, features, tech stack, getting started, usage, contributing, license).

Project name: ${fields.projectName || "Untitled Project"}
Description: ${fields.description || "N/A"}
Tech stack: ${(fields.techStack || []).join(", ") || "N/A"}
Features: ${(fields.features || []).join("; ") || "N/A"}
Install steps: ${(fields.installSteps || []).join("; ") || "N/A"}
Usage example: ${fields.usageExample || "N/A"}
License: ${fields.license || "MIT"}

Respond with ONLY the Markdown content, no commentary, no code fences around the whole thing.`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1500,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) throw new Error(`Anthropic API returned ${response.status}`);
    const data = await response.json();
    const text = (data.content || []).map((b) => b.text || "").join("\n").trim();

    res.json({ mode: "ai", markdown: text || buildTemplateReadme(fields) });
  } catch (err) {
    // graceful fallback so the feature still works without a key/network
    res.json({ mode: "template-fallback", markdown: buildTemplateReadme(fields), error: err.message });
  }
});

module.exports = router;
