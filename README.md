# DevHub — AI-Powered Developer Hub

A self-hosted hub for developers to manage everything around their coding journey in one place:

- **Portfolio / Project showcase** — add projects with tags, repo/live links, and status
- **README generator** — fill in project details and get a polished `README.md`, either from a clean template or (if you add an Anthropic API key) written by Claude
- **Coding practice tracker** — log challenges you've solved/attempted, with difficulty, topic, and time-spent stats
- **Learning tracker** — track topics you're studying with progress bars and notes
- **GitHub connector** — pull public profile info and recent repos for any GitHub username (read-only, no OAuth required)
- **Resume manager** — fill out a structured resume and export it as Markdown

It's a small full-stack app: a vanilla JS/HTML/CSS frontend talking to an Express backend, with a JSON file as the datastore so there's nothing to install or configure to get running.

## Project structure

```
devhub/
├── server.js              # Express app entry point
├── package.json
├── .env.example           # copy to .env to configure port / tokens / API key
├── data/
│   └── db.json            # flat-file datastore (auto-read/written by the API)
├── src/
│   ├── lib/db.js          # tiny read/write/id-generation helper
│   └── routes/
│       ├── projects.js    # portfolio / project CRUD
│       ├── resume.js      # resume get/update
│       ├── learning.js    # learning tracker CRUD
│       ├── practice.js    # coding practice log CRUD + stats
│       ├── github.js      # GitHub public API integration
│       └── readme.js      # README generator (template + optional Claude call)
└── public/
    ├── index.html
    ├── css/style.css
    └── js/
        ├── api.js         # fetch wrapper
        └── app.js         # all frontend logic
```

## Getting started

```bash
cd devhub
npm install
cp .env.example .env   # optional — only needed for a GitHub token or Anthropic key
npm start
```

Then open **http://localhost:3000**.

## Configuration (all optional)

| Variable | Purpose |
|---|---|
| `PORT` | Port to run on (default `3000`) |
| `GITHUB_TOKEN` | Raises the GitHub API rate limit from 60/hr to 5,000/hr. Create a token with no scopes at https://github.com/settings/tokens |
| `ANTHROPIC_API_KEY` | If set, the README generator calls Claude for a more tailored write-up. Without it, README generation still works fully offline using a template. |

## API reference

All endpoints are under `/api`.

| Method | Path | Description |
|---|---|---|
| GET/POST/PUT/DELETE | `/projects` , `/projects/:id` | Manage portfolio projects |
| GET/PUT | `/resume` | Get or replace the resume document |
| GET/POST/PUT/DELETE | `/learning`, `/learning/:id` | Manage learning-tracker items |
| GET/POST/PUT/DELETE | `/practice`, `/practice/:id` | Manage coding-practice log entries |
| GET | `/practice/stats` | Aggregate practice stats (solved count, by difficulty, total minutes) |
| GET | `/github` | Currently connected GitHub username |
| POST | `/github/connect` | Connect a public GitHub username `{ username }` |
| GET | `/github/profile?username=` | Fetch profile + recent repos for a username |
| POST | `/readme/generate` | Generate a README from project fields; `mode: "template"` or `"ai"` |

## Notes on scope / next steps

This is a working single-user local app meant as a solid starting point, not a production SaaS. If you want to take it further:

- Swap `data/db.json` for a real database (SQLite/Postgres) once you need multiple users
- Add real GitHub OAuth if you want to write back to a user's GitHub (e.g. auto-create repos) rather than just reading public data
- Add authentication if you deploy this somewhere multi-user
- Wire the "coding practice" section up to a real code execution sandbox (e.g. Judge0) if you want in-browser code running rather than a practice log
