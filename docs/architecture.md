# ResumeX architecture

## Runtime flow (web application)

```mermaid
flowchart TD
    A[POST /api/analyze: résumé + role + job description] --> B[Validate file: extension, MIME, signature, size]
    B --> C[Validate role and job description]
    C --> D[Extract résumé text in memory]
    D --> E[Groq: extract job requirements — once]
    E --> F{Scorable requirements?}
    F -->|No| X[422 validation error, no score]
    F -->|Yes| G[Groq: structured résumé]
    G --> H[Deterministic evidence matching: app.scoring]
    H --> I[Match score and breakdown: app.analysis]
    I --> J[Skill gaps and relevant evidence: app.analysis]
    J --> K[Groq: explanation and advice, validated]
    K -->|failure| L[Built-in fallback advice]
    K --> M[JSON result]
    L --> M
```

Manual analysis keeps no session or upload history. Placement analysis reads a pinned catalogue and local SQLite approval ledger. See the README for the private placement inputs.

## Modules

| Module | Responsibility |
|---|---|
| `app/api.py` | FastAPI app: `/api/health`, `/api/analyze`, upload validation, safe error responses |
| `app/analysis.py` | Analysis pipeline: input validation, in-memory text extraction, single requirement extraction, match score, skill gaps, relevant evidence, advice generation and fallback |
| `app/resume_parser.py` | Groq prompts for job requirements (`parse_job_requirements`) and résumés (`parse_resume`), `JobD`/`Resume` models, PDF/DOCX readers, and the CLI |
| `app/scoring.py` | Deterministic evidence matching per criterion. Records whether skill evidence came from a skills list or only a narrative mention. |
| `app/skill_normalizer.py`, `app/skill_aliases.json` | Skill-name normalisation and the explicit alias list |
| `app/comparison_result.py` | Result models used by the CLI's qualitative review |
| `app/screening_snapshot.py`, `app/ranking.py`, `app/job_description_cli.py`, `app/job_description_loader.py` | CLI snapshots, ranking and job description loading |
| `app/jd_analysis.py`, `app/jd_analysis_cli.py` | Offline, rule-based analysis of historical job descriptions (CLI) |
| `app/jd_role_*.py`, `app/role_*.py`, `app/source_evidence.py` | Experimental role-classification pilot (CLI). Not used by the web application. |
| `frontend/src/App.jsx` | Single-page form and results view |
| `frontend/src/analysis.js` | Display rules for the form and results (unit-tested) |

## Boundaries

- **The language model never sets the score.** It extracts requirements and résumé fields and writes explanation and advice text. Advice is validated: advice for skills outside the computed gap list is discarded, and any numeric field is ignored.
- **Missing evidence is reported as "not found in résumé", never as lacking the skill.**
- **Requirements are extracted once per analysis** and reused for scoring, gaps and advice.
- **The web app and the CLI score differently.** The web analysis gives half credit for narrative-only evidence; the CLI keeps the original equal-item score.
