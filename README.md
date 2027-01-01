# 🎯 OppTrack — Placement & Clinical Application Assistant

> **Intelligent campus placement tracker, Google OAuth calendar & email synchronizer, and AI-powered Chrome Extension for automatic form filling.**

[![Live Demo](https://img.shields.io/badge/Live%20App-Vercel-black?logo=vercel)](https://opp-track-clinical-placement.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub-Repo-blue?logo=github)](https://github.com/nikhilpuppalwar/OppTrack-Clinical-Placement)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

---

## 🎨 Modern Design System

OppTrack features a restrained, accessible Light & Dark design system (documented in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) and [client/src/theme.css](client/src/theme.css)):
- **Primary Teal (`#0D9488` light / `#14B8A6` dark)**: Primary actions, active toggle switches, and key progress indicators.
- **Slate Navy (`#0F172A` light / `#F8FAFC` dark)**: High-contrast headings and body typography (`Manrope`).
- **Surfaces & Borders**: Crisp `--surface` (`#FFFFFF` / `#131E32`) on `--bg` (`#F8FAFC` / `#0B1120`) with hairline `--border` (`#E2E8F0` / `#22334F`) and a shared 4-variant `.btn` system.

---

## ✨ Features & Capabilities

### 1. 🌐 Web Application
- **Dashboard Overview** — Active opportunity metrics, **Application Conversion Funnel** (`Applied → OA → Interview → Offer`), **Due in 48h & Not Applied** priority queue, upcoming deadlines, and quick actions.
- **Opportunities Tracker & Detail View** — Create, filter, sort, and track applications across stages (`Not Applied`, `Applied`, `OA / Test`, `Interview`, `HR Round`, `Offer`, `Rejected`) with **JD Skill Match & Keyword Check**, **Submitted Form Responses** history, and smart portal link labeling.
- **Calendar View** — Full-month and weekly schedule of interview dates, drive deadlines, and preparation milestones.
- **Google OAuth Integrations**:
  - **Gmail Auto-Fetch**: Queries your inbox for campus drive emails, shortlists, and placement notifications with one-click conversion into opportunity cards.
  - **Google Calendar Sync**: Automatically writes application deadlines, online tests, and interview schedules to your Google Calendar with custom reminders.
- **Developer Testing Program (100-User Cap)**:
  - Built-in applicant request page (`/google-tester`) for students to submit their Gmail.
  - Shows real-time slots availability (1 Developer + Approved Testers / 100 User Google Cap).
  - Automatically dispatches an instant notification email to the administrator with one-click links to Google Cloud Console Audience test users.
- **Automated Deadline Notifications**:
  - Daily cron service notifies students before critical test and application deadlines directly via platform SMTP — no manual user SMTP configuration required.
- **Profile Vault & Education Track Mode** — Centralized storage for candidate credentials:
  - **Education Track (`Regular 12th` vs `Diploma / DSE`)** so Diploma students automatically map `diplomaPercent` and mark 12th-only fields as `N/A`.
  - Technical skills, projects, certifications, LinkedIn, GitHub, and portfolio links.
- **Data Backup & CSV Export** — Portable JSON backup/restore (Merge or Replace) and Excel-ready UTF-8 CSV export with formula-injection protection.
- **Multi-LLM AI Configuration** — Support for Groq Cloud, Google Gemini (with automatic model fallback), OpenAI, OpenRouter, Anthropic, and local Ollama / OpenAI-compatible endpoints.

---

### 2. 🧩 Chrome Extension (MV3)
- **Server Wake-up & Progress Splash** — Checks Vercel & Render server health on popup open with live status pills and a progress bar during Render cold starts.
- **AI Vector Autofill & Match Score** — Scans Google Form questions and options (`radio`, `checkbox`, `dropdown`), maps them to your Profile Vault via LLM + Vector DB, and displays per-field confidence dots plus overall average match score.
- **Mandatory Check, `Mark N/A` & Direct Vault Sync** — Detects mandatory (`*`) vs optional questions, highlights unfilled fields with `+ Add to Vault` / `Mark N/A`, and immediately updates your Profile Vault and Vector DB index.
- **Pre-Fill Eligibility Warning** — Alerts you in the popup if your profile does not meet the matched opportunity's cut-off criteria.
- **Save Filled Answers to Opportunity** — Saves filled Q&A pairs directly to the matched company's `OpportunityDetail` (both manually from the toolbar/popup and automatically on `formResponse` submit), or prompts for Company/Role details to create a new Opportunity with a 1-click **Open OpportunityDetail →** link.
- **Form Draft Recovery** — Caches filled answers per form URL in `chrome.storage.local` with a **Restore Last Fill** button.

---

## 🏗️ Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19 (Vite 8), React Router v7, Lucide Icons, CSS Design Tokens (`theme.css`) |
| **Backend** | Node.js, Express 5, Nodemailer, node-cron |
| **Database** | MongoDB Atlas (Mongoose 9) |
| **Integrations** | Google Cloud OAuth2, Gmail API (v1), Google Calendar API (v3) |
| **AI Providers** | Groq (Llama 3.3 / 3.1), Google Gemini (2.0 / 1.5 Flash), OpenAI (GPT-4o), OpenRouter |
| **Extension** | Chrome Manifest V3 (Vanilla JS, Content Scripts, Service Worker) |

---

## 🚀 Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/nikhilpuppalwar/OppTrack-Clinical-Placement.git
cd OppTrack-Clinical-Placement
```

### 2. Configure Server Environment Variables

Create a `.env` file in the `server/` directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret_key
CLIENT_URL=http://localhost:5173

# Google OAuth Credentials (Google Cloud Console)
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/google/callback

# Platform SMTP (For automated student reminders & tester notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_gmail_app_password
ADMIN_EMAIL=your_email@gmail.com
```

### 3. Install & Start Backend

```bash
cd server
npm install
npm run dev
```

The backend server starts on `http://localhost:5000`.

### 4. Install & Start Frontend

```bash
cd ../client
npm install
npm run dev
```

The frontend web app will be available at `http://localhost:5173`.

---

## 🧩 Chrome Extension Installation

### Developer Mode Installation

1. Open Google Chrome and navigate to `chrome://extensions/`.
2. Toggle on **Developer mode** in the top-right corner.
3. Click **Load unpacked**.
4. Select the `extension/` directory from this repository.
5. Pin the OppTrack extension to your toolbar and sign in with your OppTrack account.

### Packaged Download (.zip)

> ⬇️ **[Download OppTrack.AutoFill.Extension.zip](https://github.com/nikhilpuppalwar/OppTrack-Clinical-Placement/releases/download/extension/OppTrack.AutoFill.Extension.zip)**

---

## 🛡️ Google OAuth & Tester Program Workflow

Under Google Cloud policies, unverified applications run in **Testing Mode**, which enforces a hard limit of **100 authorized test users**:

```
[Student / Applicant]
         │
         ▼
Submits Gmail at /google-tester
         │
         ▼
[OppTrack Backend] ─────────► Sends Alert Email to Platform Admin
                                  │
                                  ▼
                     Admin clicks direct link to
                     Google Cloud Console Audience
                                  │
                                  ▼
                     Admin adds Gmail to Test Users
                                  │
                                  ▼
[Student connects Gmail & Calendar with zero verification errors!]
```

---

## 📁 Repository Structure

```
OppTrack-Clinical-Placement/
├── client/                     # React.js Frontend (Vite)
│   ├── src/
│   │   ├── pages/              # Dashboard, Opportunities, Calendar, HelpGuide, GoogleTesterPage...
│   │   ├── components/         # Sidebar, Navbar, Modals...
│   │   ├── api/                # Centralized Axios API services
│   │   └── context/            # AuthContext & state providers
│   └── package.json
│
├── server/                     # Node.js / Express Backend
│   ├── controllers/            # opportunity, gmail, calendar, tester, settings, aiForm...
│   ├── models/                 # User, Opportunity, TesterRequest, Profile...
│   ├── routes/                 # API endpoints (REST)
│   ├── services/               # reminder, gmailSync, calendarSync, aiExtraction, formFieldPolicy...
│   ├── server.js               # Express application entrypoint
│   └── package.json
│
├── DESIGN_SYSTEM.md            # Color, typography, spacing, radius & component tokens
├── REDESIGN_CHANGELOG.md       # UI/UX redesign documentation
│
└── extension/                  # Chrome Manifest V3 Extension
    ├── popup/                  # Extension UI & controls
    ├── content/                # Page scanner & intelligent autofill
    ├── background.js           # Background worker & auth router
    └── manifest.json
```

---

## 🚀 Live Deployment (Vercel + Render)

- **Frontend (Vercel):** [https://opp-track-clinical-placement.vercel.app](https://opp-track-clinical-placement.vercel.app)


### Frontend Configuration (Vercel)
- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variable:**
  ```env
  VITE_API_URL=https://opptrack-clinical-placement.onrender.com/api
  ```
  *(Pre-configured in `client/.env.production`)*

### Backend Configuration (Render)
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `node server.js`
- **Environment Variables:**
  ```env
  PORT=5000
  MONGO_URI=your_mongodb_atlas_uri
  JWT_SECRET=your_jwt_secret
  CLIENT_URL=https://opp-track-clinical-placement.vercel.app
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_USER=your_email@gmail.com
  SMTP_PASS=your_app_password
  ```

## 👤 Author

**Nikhil Puppalwar**
- Institution: Pimpri Chinchwad College of Engineering (PCCOE), Pune
- Email: nikhilpuppalwar16@gmail.com
- GitHub: [@nikhilpuppalwar](https://github.com/nikhilpuppalwar)

---

## 📜 License

This project is open source and available under the [MIT License](LICENSE).
