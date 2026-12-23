# CareerLens – Resume Screening System

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![SQLite](https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)

CareerLens is a student-built resume workspace for drafting a resume, comparing it with a job description, and reviewing saved analysis results. It brings a React interface together with a FastAPI backend and a local SQLite database.

> **How to interpret results:** Resume analysis uses a rule-based keyword-overlap and experience heuristic. It does not use an AI model, provide a validated ATS score, or retrieve live job-market data.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [API overview](#api-overview)
- [Testing](#testing)
- [Screenshots](#screenshots)
- [Team](#team)
- [Learning outcomes](#learning-outcomes)
- [Limitations and future improvements](#limitations-and-future-improvements)

## Features

- **Account and profile:** Register, sign in, update profile details, upload a profile photo, and save account preferences.
- **Resume builder:** Complete a guided, multi-step form, save a resume draft to the account, preview it, and use the browser print dialog to save a PDF. The interface labels this area “AI Resume Builder,” but the current implementation does not generate content with AI.
- **Resume analysis:** Upload a PDF, JPEG, PNG, or WebP resume (up to 10 MB) and compare extracted text with a supplied job description. View the heuristic match score, matched and missing keywords, an experience estimate, and an extracted-text preview.
- **Role matching:** Compare keywords from the latest saved analysis with a small set of built-in skills for supported job roles.
- **Career wheel and skills guidance:** Use a random category prompt to choose a review focus and see matched keywords with general next-step suggestions. The wheel does not calculate category-specific scores.
- **History and analytics:** Review saved resume drafts, uploaded resumes, and analysis reports; see saved score history in charts.

Uploaded resumes, profile photos, and the SQLite database are stored locally by default. Analysis results are account-scoped in the application; use synthetic data for demonstrations and do not use a public deployment for real personal information.

## Technology

| Area | Technologies |
|---|---|
| Frontend | React 19, Create React App (`react-scripts`), React Router, Lucide React, Recharts |
| Backend | Python 3.10+, FastAPI, Pydantic, Uvicorn, `python-multipart` |
| Storage | SQLite via Python’s standard library; local filesystem for uploaded files |
| Resume extraction | `pdfplumber` for PDFs, Pillow and `pytesseract` for images; Tesseract OCR must be installed separately for image analysis |
| Sessions | PyJWT signed session cookies and PBKDF2 password hashing |
| Tests | React Testing Library/Jest and Python `unittest` with FastAPI TestClient |

The web application uses `backend/requirements-web.txt`. The separate `backend/requirements.txt` contains the project's earlier NLP/ML environment and is not required to run the current web application.

## Architecture

The browser sends API requests to the React app. During local development, the Create React App proxy forwards those requests to FastAPI. The backend reads and writes account data in SQLite and stores uploaded resume and profile image files on the local filesystem.

```mermaid
flowchart LR
    U[Browser] --> F[React frontend]
    F -->|HTTP API requests via development proxy| A[FastAPI backend]
    A -->|Account, resume and report data| D[(SQLite database)]
    A -->|Resume and profile image files| S[Local file storage]
```

By default, the database and uploaded files are created under `resume-screening/backend/data/`. The backend accepts configuration overrides through environment variables; see [Getting started](#getting-started).

## Project structure

```text
.
├── README.md
├── .gitignore
└── resume-screening/
    ├── backend/
    │   ├── app/
    │   │   ├── main.py              # FastAPI routes and application setup
    │   │   ├── database.py          # SQLite connections and schema initialization
    │   │   ├── schemas.py           # Request validation models
    │   │   ├── security.py          # Password hashing and session tokens
    │   │   └── utils.py             # Resume text extraction and analysis
    │   ├── tests/
    │   │   └── test_api.py          # API and account-isolation tests
    │   ├── requirements-web.txt
    │   └── requirements-test.txt
    └── frontend/
        ├── public/
        ├── src/
        │   ├── App.js               # Routed application screens
        │   ├── App.css              # Application styles
        │   └── services/api.js       # Frontend API client
        ├── package.json
        └── package-lock.json
```

## Getting started

### Prerequisites

- Python 3.10 or newer
- Node.js and npm
- Tesseract OCR installed and available on `PATH` if you want to analyze image resumes. Text-based PDFs do not require Tesseract.

The following commands use PowerShell on Windows.

### 1. Set up and start the backend

```powershell
cd .\resume-screening\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements-web.txt
$env:CAREERLENS_JWT_SECRET = python -c "import secrets; print(secrets.token_urlsafe(48))"
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Keep the generated session secret private. The command above creates a new secret for that terminal session; existing sessions will no longer validate after the backend restarts with a different secret. For persistent local sessions, set a private `CAREERLENS_JWT_SECRET` in your user environment.

Optional backend settings:

| Variable | Purpose |
|---|---|
| `CAREERLENS_JWT_SECRET` | Required session-signing secret of at least 32 characters |
| `CAREERLENS_DB_PATH` | Override the default SQLite database path |
| `CAREERLENS_STORAGE_PATH` | Override the local upload storage path |
| `CAREERLENS_ALLOWED_ORIGINS` | Comma-separated allowed browser origins |
| `CAREERLENS_COOKIE_SECURE` | Set to `true` when using HTTPS |

The default database is `resume-screening/backend/data/careerlens.sqlite3`; uploaded files are stored under the same `data` directory.

### 2. Set up and start the frontend

Open a second PowerShell terminal from the repository root:

```powershell
cd .\resume-screening\frontend
npm install
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The frontend's development proxy targets the backend at `http://127.0.0.1:8000`. Leave `REACT_APP_API_URL` unset for this local setup.

Create an account in the app, then try the builder or analyze a sample resume against a job description. The FastAPI interactive documentation is available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/auth/register`, `/auth/login`, `/auth/logout` | Account registration and session actions |
| `GET` | `/auth/me` | Read the current session |
| `GET`, `PATCH` | `/profile` | Read or update the signed-in user's profile |
| `POST`, `GET` | `/profile/photo` | Upload or retrieve the signed-in user's profile photo |
| `GET`, `POST` | `/resumes` | List resumes or save a builder draft |
| `POST` | `/resumes/analyze` | Analyze and save an uploaded resume |
| `GET` | `/resumes/{id}`, `/resumes/{id}/download` | Read a saved draft or download an owned upload |
| `GET` | `/history`, `/history/{id}` | List or retrieve saved analysis reports |
| `POST` | `/roles/match` | Compare the latest analysis with a supported role |
| `GET` | `/analytics` | Read saved analysis-score history |
| `GET`, `PATCH` | `/settings` | Read or update account preferences |
| `POST` | `/screen` | Legacy stateless screening endpoint |

The legacy `/screen` endpoint does not save a report and remains unauthenticated for compatibility. The frontend uses `/resumes/analyze` for saved, account-scoped analysis.

## Testing

Install the backend test dependencies and run the API tests from `resume-screening/backend`:

```powershell
python -m pip install -r requirements-test.txt
python -m unittest discover -s tests -v
```

Run the frontend tests and production build from `resume-screening/frontend`:

```powershell
npm test -- --watchAll=false
npm run build
```

## Screenshots

No project screenshots are currently included in the repository. Add genuine screenshots here when they are available.

## Team

- Khushi Rani
- Hansika
- Anushka Deshwal

## Learning outcomes

This project brings together frontend component design, REST API integration, request validation, local persistence, session-based authentication, file handling, and automated testing. It also provides experience collaborating on a full-stack application and documenting setup, limitations, and reproducible development workflows.

## Limitations and future improvements

### Current limitations

- The match score is a simple keyword-overlap and experience heuristic, not an AI-generated or validated ATS score.
- Role matching uses a small built-in keyword list rather than live job requirements.
- The career wheel chooses a review prompt; it does not calculate category-specific results.
- Image resume analysis depends on a separate local Tesseract installation.
- The resume builder saves structured form data and provides a browser-print preview; the backend does not generate a formatted PDF file.
- This is a local academic project, not a production-hardened hosted service.

### Future improvements (proposed)

- Add genuine screenshots and a short demonstration guide.
- Improve resume export with a downloadable, consistently formatted PDF.
- Expand role skill data and make its sources and update process clear.
- Add accessibility, upload, and security testing as the application evolves.
- Consider optional AI-assisted feedback only with clear disclosure, privacy safeguards, and measurable evaluation.
