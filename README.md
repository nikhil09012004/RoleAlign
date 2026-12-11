# RoleAlign

RoleAlign compares a PDF or DOCX résumé with a job description or a reviewed university placement posting. It shows what the résumé supports and which requirements could use clearer evidence.

## About

RoleAlign is an intelligent resume analysis and job matching platform designed to help students and job seekers understand how well their resumes align with specific job requirements. Built with AI-powered analysis, RoleAlign provides detailed, evidence-based feedback to improve your chances of landing your dream role.

### Why RoleAlign?

Job applications can feel like a black box. You submit your resume and wonder: "Does my experience actually match what they're looking for?" RoleAlign removes that uncertainty by:

- **Providing transparency** - See exactly which requirements you meet and which need stronger evidence
- **Offering actionable insights** - Get specific recommendations on how to strengthen your resume
- **Supporting multiple analysis modes** - Compare against custom job descriptions or curated university placement postings
- **Ensuring evidence-based results** - Every match is backed by concrete citations from your resume and the job posting

### Key Features

**🎯 Intelligent Matching**
- AI-powered extraction of job requirements and resume qualifications using Groq LLM
- Deterministic scoring algorithm ensures consistent, reproducible results
- Skill normalization handles synonyms and variations (e.g., "JS" and "JavaScript")

**📊 Detailed Analysis**
- Requirement-by-requirement breakdown showing what you meet and what you don't
- Direct quotations from job postings with corresponding resume evidence
- Priority-ranked improvement suggestions
- Credit-based scoring system for placement roles

**🔍 Dual Analysis Modes**
1. **Manual Job Description Mode** - Paste any job posting and analyze your resume against it
2. **Placement Analysis Mode** - Target specific university placement opportunities with pre-reviewed criteria

**💼 Career Development Tools**
- Learning roadmaps tailored to your target role
- Technology-specific curriculum recommendations
- Skill gap analysis with improvement priorities
- Role family exploration and benchmarking

**🛡️ Privacy First**
- No upload history is stored
- Documents are processed only during the request lifecycle
- Local deployment keeps your data under your control
- Optional reviewer mode for authorized placement data administration

### Technology Stack

**Backend**
- **FastAPI** - High-performance REST API with automatic OpenAPI documentation
- **Python 3.10** - Core analysis, scoring, and document processing
- **Groq LLM** - Structured information extraction with openai/gpt-oss-120b model
- **SQLite** - Local storage for placement review decisions
- **PyPDF2 & python-docx** - Resume document parsing

**Frontend**
- **React 18** - Modern, component-based UI
- **Vite** - Fast development and optimized production builds
- **Vitest** - Unit testing framework
- **CSS3** - Responsive, accessible styling

**Infrastructure**
- Cross-platform support (Windows, macOS, Linux)
- RESTful API design with comprehensive error handling
- CORS-enabled for local development
- Automated testing with unittest and Vitest

### Use Cases

**For Students**
- Prepare for university placement drives with pre-reviewed role criteria
- Understand which companies and roles align with your current skills
- Build targeted learning plans to bridge skill gaps

**For Job Seekers**
- Get objective feedback on resume-job fit before applying
- Identify which experiences to highlight for different roles
- Prioritize skill development based on market demands

**For Career Services**
- Provide data-driven resume counseling
- Track student readiness for specific placement opportunities
- Maintain evidence-based approval workflows for placement criteria

### Project Goals

RoleAlign aims to democratize access to intelligent career guidance by:
- Making resume analysis transparent and actionable
- Reducing bias in initial screening through evidence-based matching
- Empowering candidates to present their qualifications effectively
- Supporting educational institutions in placement preparation

The platform is built as an MVP with extensibility in mind, supporting both general job market applications and specialized university placement workflows.

## What you can use

- **Manual job description.** Paste a role title and job description. Groq extracts requirements and résumé information, then Python computes the score and shows evidence and improvement priorities.
- **Placement analysis.** With authorized local placement data, choose a target role backed by one of four reviewed postings. The current MVP covers PlatinumRx Frontend Intern, Battery Smart Data Engineer, Xeno AI Native Data Analyst Intern, and ATI Motors Software Testing Intern. Trevel is excluded.
- **Evidence-backed results.** Placement results show employer quotations and résumé evidence for each criterion. “Not found in your resume” describes the submitted document.

Placement checklists use current human-approved, source-supported required criteria bound to the catalogue publication. At least three independent criteria must pass validation. Every branch of a supported OR group must be approved, and matching any branch satisfies that criterion once. Preferred evidence and eligibility remain separate. Scores reflect the reviewed checklist available to this MVP.

## Architecture

React and Vite provide the browser UI. FastAPI validates uploads and coordinates extraction and scoring. SQLite stores local review decisions.

```mermaid
flowchart LR
    UI[React browser interface] --> API[FastAPI]
    API --> Extract[PDF and DOCX text extraction]
    Extract --> Model[Groq structured extraction]
    API --> Review[Optional local placement publication and reviewer ledger]
    Model --> Score[Deterministic Python scoring]
    Review --> Score
    Score --> API
```

## Setup

Use Python 3.10 and Node.js 24 with npm. The setup targets Windows 10/11, macOS, and Linux. Run the commands from a local clone.

### Windows PowerShell

```powershell
git clone https://github.com/nikhil09012004/RoleAlign.git
cd RoleAlign
py -3.10 -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd --prefix frontend ci
Copy-Item .env.example .env
```

### macOS and Linux

```sh
git clone https://github.com/nikhil09012004/RoleAlign.git
cd RoleAlign
python3.10 -m venv venv
./venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci
cp .env.example .env
```

Set **GROQ_API_KEY** in the root .env for analysis. Your Groq account must have access and quota for the configured model, currently openai/gpt-oss-120b. Provider rates and account limits apply. Health checks and automated tests use no live inference.

### Run locally

Start the backend from the repository root.

```powershell
.\venv\Scripts\python.exe -m uvicorn app.api:app --app-dir . --host 127.0.0.1 --port 8022 --no-proxy-headers --reload --reload-dir app
```

```sh
./venv/bin/python -m uvicorn app.api:app --app-dir . --host 127.0.0.1 --port 8022 --no-proxy-headers --reload --reload-dir app
```

Uvicorn reloads when Python files under the app directory change. Vite applies frontend source edits automatically. Restart the affected server after changing its environment or installing dependencies.

In another terminal at the root, run the frontend. On PowerShell use npm.cmd in place of npm.

```sh
npm --prefix frontend run dev -- --strictPort
```

Open [RoleAlign locally](http://127.0.0.1:5173). Select a target role and upload a résumé. Each available role currently uses a reviewed checklist from one company. Use **Manual job description** to enter your own role and JD or when placement data is unavailable.

The browser defaults to 127.0.0.1:8022. VITE_API_URL overrides the frontend endpoint at Vite startup or build time. Backend CORS allows localhost and 127.0.0.1 on port 5173.

## Private placement setup

A public clone supports manual analysis. For placement, obtain these exact files from an authorized custodian and preserve the paths and bytes.

| Local path | Purpose |
|---|---|
| outputs/placement_level1_catalogue/catalogue.jsonl | Pinned notice inventory |
| outputs/placement_intelligence/phase-f/build-manifest.json | Publication identity and artifact digests |
| outputs/placement_intelligence/phase-f/role-families.json | Role families |
| outputs/placement_intelligence/phase-f/role-family-membership.json | Original posting membership |
| outputs/placement_intelligence/phase-f/company-skill-evidence.json | Evidence and citations |
| job_descriptions/portal_2027/ | Original HTML for quotation and source hash verification |
| outputs/placement_review/approval-ledger-v1.sqlite3 | Genuine current approvals for the same publication |

Keep all these assets private. With missing catalogue files, placement endpoints return 503. With an intact catalogue and missing approvals, scoring remains unavailable. Optional local reviewer administration uses ROLEALIGN_REVIEW_MODE, ROLEALIGN_REVIEWER_ID and ROLEALIGN_REVIEW_TOKEN in the backend process environment. See [local reviewer setup](docs/placement-evidence-review.md).

## API

[Interactive API documentation](http://127.0.0.1:8022/docs) is available while the backend is running.

| Method and route | Use |
|---|---|
| GET /api/health | Returns a JSON status of ok |
| GET /api/placement/target-roles | Eligible target categories, reviewed checklists and coverage |
| POST /api/placement/target-roles/{target_id}/analyze | Multipart resume and checklist_version |
| GET /api/placement/roles | Browse families and postings |
| GET /api/placement/reviewed-roles | Returns a roles array with eligible postings |
| GET /api/placement/roles/{role_id} | Evidence, readiness and current checklist version |
| POST /api/placement/roles/{role_id}/analyze | Multipart resume and checklist_version |
| POST /api/analyze | Multipart resume, role and job_description |

```sh
curl http://127.0.0.1:8022/api/health
curl -F 'resume=@sample.pdf' -F 'role=Data Engineer' \
  -F 'job_description=Build data pipelines. SQL and Python are required.' \
  http://127.0.0.1:8022/api/analyze
```

Use curl.exe and put the request on one line in PowerShell. The manual response includes score breakdown, skill matches and advice. The placement response includes score, earned/possible credits and criterion results with citations. Uploads accept text-based PDF and DOCX up to 10 MB. Typical errors include 413 for size, 415 for unsupported type, 422 for invalid input, 409 for an outdated placement checklist, 502 for extraction failure and 503 for unavailable configuration or catalogue.

## Tests and development

From the repository root:

```sh
./venv/bin/python -B -m unittest discover -s tests
npm --prefix frontend test
npm --prefix frontend run build
```

On Windows use .\venv\Scripts\python.exe and npm.cmd. Some placement integration tests use the original local publication and HTML as read-only inputs. Reviewer test decisions use temporary ledgers.

- **app/** contains the API, document parsing, scoring, and placement validation.
- **frontend/** contains the React application and frontend tests.
- **tests/** contains backend tests and synthetic fixtures.
- **docs/** contains design and operational notes.

For contributions, open an issue or a pull request with a focused change and its test results. Keep keys, personal documents, local databases and portal data out of commits.

## Contributors

- [nikhil09012004](https://github.com/nikhil09012004)

## Privacy and limitations

The API reads uploaded documents for the duration of the request. Multipart parsing can use temporary files. RoleAlign does not keep an upload history. Extracted text goes to Groq. Use documents you are authorized to share and review the provider's data terms. Scanned PDFs need a text layer. This local MVP covers the reviewed criteria and has no production deployment support. Screenshots are omitted because no release-ready screenshot was selected.

If the browser cannot connect, check the Vite address and backend health. A stale backend on port 8000 can respond to health while missing placement endpoints. If port 8022 or 5173 is occupied, identify the owner before stopping it. After changing VITE_API_URL, restart Vite. For missing model access, verify the backend account quota and key configuration.

## License

No project license is currently declared. Ask the repository owner about reuse or redistribution. Third-party dependencies retain their own licenses. University source data and review decisions require separate authorization.
