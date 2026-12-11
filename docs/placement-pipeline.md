# Placement role and skill catalogue

University placement data for the collected **2027-batch placement season** (apply-before dates
Aug 2025 – Sep 2026). The statistics describe this university's notices, not industry-wide trends.

## Pipeline

| Step | Module | Command |
|---|---|---|
| Import the portal export (verified, never overwrites) | `app/placement_documents.py` | `python -m app.placement_cli import-zip PATH` |
| Rule-based reading of every page (no AI) | `app/placement_documents.py` | `python -m app.placement_cli ingest` |
| Groq extraction with evidence checks | `app/placement_extraction.py` | `python -m app.placement_cli extract-all --yes --interval 30` |
| Re-check stored responses with current rules (no API calls) | `app/placement_cli.py` | `python -m app.placement_cli replay --run RUN [--files F ...]` |
| Role consolidation and skill consensus (no API calls) | `app/placement_catalogue.py` | `python -m app.placement_cli build-catalogue` |
| Human decisions | `app/placement_catalogue.py`, `app/placement_store.py` | `review-role`, `override-role-type` |

Store: `outputs/placement_phase1/placement_catalogue.sqlite3` (schema v5, ignored by Git).
Catalogue export: `outputs/placement_phase2/placement_role_catalogue.json` and `.md`
(read it with `app.placement_catalogue.load_catalogue`).

## Extraction

- `extract-all` processes every job notice whose **current extraction** (table `current_extractions`)
  is missing or failed. Results are saved one notice at a time, so an interrupted run resumes where it
  stopped and successful notices are never sent to Groq again. `--retry-incomplete` also retries
  incomplete ones.
- When Groq keeps rate-limiting after the allowed waits, the run stops as `paused_rate_limited` without
  marking the notice failed. Three consecutive network/API failures stop it as `paused_api_failures`.
  Permanent errors are recorded as `failed` and processing continues.
- A failed extraction never replaces a usable current extraction.
- Replays of attempts stored before `finish_reason` was recorded treat output that used the whole legacy
  3,072-token limit as truncated.

## Consolidation

Each technical posting ends in exactly one state: `assigned`, `held_for_review`, `excluded`
(non-technical) or `unresolved` (incomplete/failed extraction). A posting is assigned only when its
title names one role category **and** its own requirements or responsibilities contain that
category's evidence terms. Generic titles ("Intern"), titles naming several categories, unclear role
types, training roles and postings without role-specific evidence are held for review, with a
suggested category where the evidence points to one. Data Analyst, Data Scientist, Data Engineer and
AI/ML Engineer are separate categories. Assignments are rule-based, not human-approved; human
decisions are recorded with `review-role` and applied on the next build.

## Consensus

Counted per **distinct company** with usable evidence (a complete or needs_review extraction and at
least one accepted requirement). Several postings from one company count once; requirements that apply
to all roles count once per company; unattributed requirements are excluded and reported.

| Class | Rule |
|---|---|
| `common_required` | explicitly required by more than 50% of usable companies |
| `common_preferred` | explicitly preferred by more than 50% (never merged with required) |
| `additional_company_specific` / `company_specific` | required or preferred by 50% or fewer / by the only company |
| `mentioned` | never explicitly required or preferred; frequency never promotes it |
| `mandatory_soft_skill` | every evidenced soft skill (product decision); source counts are kept |
| `language`, `general` | language proficiency; vague expectations such as "strong technical skills" |

Evidence levels: 1 company = `insufficient_evidence`, 2 = `limited_evidence`, 3+ = `majority`.
Every role is marked provisional until its assignments are reviewed by a person.
