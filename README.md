# Signal Check — Career Profile Score

![Tests](https://github.com/golusourav72-commits/Signal-Check/actions/workflows/test.yml/badge.svg)

Scores your **LinkedIn profile, resume and GitHub** together and tells you what to fix for your target role.

**Live:** https://linkedin-profile-analysis-mpnp.onrender.com

![Home page](docs/home.png)
![Sample report, made-up data](docs/report.png)

## Features

- One score out of 100: LinkedIn 40%, resume 40%, GitHub 20%, reweighted to what you provide
- Role-aware AI review with suggested rewrites, ATS keyword match and job description match
- Resume upload as PDF, image, Word or text
- Rule-based GitHub score and live headline tuner (no AI cost)
- Roast mode, fix checklist, score history chart, PDF and image export
- Reviews verified with a one-time code sent to Gmail

## Architecture

```mermaid
flowchart LR
  B["Browser (public/)"] -->|JSON| A["Express app (src/app.js)"]
  A --> R["Routes: analyze, github, reviews, stats"]
  R --> G["Gemini API"]
  R --> H["GitHub REST API"]
  R --> M[("MongoDB Atlas")]
  R --> S["Apps Script mailer"]
```

```
server.js            starts the app and connects the outside services
src/app.js           Express setup, rate limit, routes
src/routes/          one file per group of API routes
src/services/        Gemini, GitHub scoring, OTP, mail, database
public/              everything the browser can download
test/                unit and API tests (no network or keys needed)
```

Outside services are passed into `createApp`, so tests replace them with fakes.

## Problems solved

| Problem | What I did |
|---|---|
| Render's free plan blocks SMTP ports | Send review codes over HTTPS through a Google Apps Script |
| Rate limiter failed behind Render's proxy | Set Express `trust proxy` |
| Gemini models get deprecated | Model name comes from `GEMINI_MODEL` |
| Temporary Gemini errors broke scans | Retry 429 and 503 with exponential backoff |
| GitHub failures showed a misleading message | Added token support and show the real error |
| AI output was inserted as raw HTML | Escape it before rendering |
| Server files were publicly downloadable | Serve only `public/` |
| Free server takes time to wake up | Show a notice when a request is slow |

## Run it locally

Needs Node 18 or newer.

```bash
npm install
cp ".env example" .env   # then add your keys
npm start                # http://localhost:3000
npm test
```

| Variable | Needed for |
|---|---|
| `GEMINI_API_KEY` | AI scoring (required) |
| `GEMINI_MODEL` | Choosing the model |
| `GITHUB_TOKEN` | Higher GitHub API limit |
| `MONGODB_URI` | Reviews and usage counts |
| `MAIL_SCRIPT_URL`, `MAIL_SCRIPT_SECRET` | Review verification emails |

## API

| Route | Method | Purpose |
|---|---|---|
| `/api/parse-pdf` | POST | Split a LinkedIn or resume file into sections |
| `/api/analyze`, `/api/analyze-resume` | POST | Score sections for a role |
| `/api/jd-match` | POST | Compare a profile with a job description |
| `/api/roast` | POST | Roast mode |
| `/api/github-score` | POST | Rule-based GitHub score |
| `/api/send-otp`, `/api/verify-otp` | POST | Verify a Gmail address |
| `/api/reviews` | GET, POST | List or add reviews |
| `/api/stats`, `/api/track-scan` | GET, POST | Usage counts |
| `/health` | GET | Health check |

## Privacy

PDF, Word and text files are read in the browser, and only their text is sent. Images are sent whole. See the FAQ on the site for details.

---

Built by Sourav
