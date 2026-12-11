"""Weighted coverage of the skills defined for each student-facing role."""

import re
import unicodedata

from app.learning_assessment import learning_context
from app.roadmap_technologies import technology_evidence
from app.skill_normalizer import aliases_for_skill

from app.roadmap_curriculum import assess, curriculum

from app.placement_ai_specialties import SPECIALTIES
from app.placement_skill_profiles import PROFILES



# Relative preparation priorities. Each role has a 100-point budget.
WEIGHTS = {
    "full-stack": dict(web=15, frontend=20, backend=20, apis=15, database=15, testing=10, git=5),
    "sales": dict(prospecting=25, outreach=15, discovery=20, pipeline=15, pitching=20, reporting=5),
    "backend": dict(language=25, apis=20, databases=20, services=10, security=10, testing=15),
    "qa": {"test-design": 25, "regression": 15, "defects": 15, "automation": 20, "api": 15, "scripting": 10},
    "data-scientist": dict(python=15, stats=20, prep=15, modeling=25, evaluation=15, visualization=10),
    "data-analyst": dict(sql=25, spreadsheets=15, cleaning=15, dashboards=20, analysis=20, python=5),
    "data-engineer": dict(sql=20, python=15, pipelines=25, warehousing=15, distributed=10, orchestration=10, quality=5),
    "cloud-devops": dict(linux=15, cloud=20, containers=15, cicd=20, iac=20, monitoring=10),
    "frontend": {"html-css": 20, "javascript": 25, "frameworks": 20, "responsive": 15, "apis": 10, "git": 5, "debugging": 5},
    "ai-ml:applied-ai": dict(python=20, integration=40, evaluation=25, delivery=15),
    "ai-ml:rag": dict(llm=15, ingestion=15, retrieval=25, rag=25, eval=20),
    "ai-ml:agents": dict(tools=25, workflow=30, state=15, apis=15, eval=15),
    "ai-ml:nlp": dict(text=20, tasks=30, transformers=25, adaptation=25),
    "ai-ml:voice": dict(asr=30, tts=25, audio=25, realtime=20),
    "ai-ml:vision": {"image-processing": 20, "detection": 35, "vision-models": 25, "evaluation": 20},
    "ai-ml:ml": dict(python=15, features=20, training=30, evaluation=20, delivery=15),
    "ai-ml:mlops": dict(delivery=30, containers=20, lifecycle=25, monitoring=25),
}



DEFINITIONS = {role[0]: role[4] for role in PROFILES if role[0] != "ai-ml"}
DEFINITIONS.update({f"ai-ml:{role[0]}": role[5] for role in SPECIALTIES})




def rubric(role_id):
    return [{"id": key, "label": label, "weight": WEIGHTS[role_id][key]}
            for key, label, _ in DEFINITIONS[role_id]]




# A concrete action and a skill must appear in the same r�sum� clause.
ACTION = re.compile(
    r"\b(?:built|developed|implemented|designed|created|wrote|trained|fine.tuned|"
    r"deployed|automated|tested|validated|evaluated|integrated|configured|"
    r"analyzed|analysed|queried|optimized|maintained|debugged|"
    r"generated|qualified|negotiated|closed|tracked|monitored|cleaned)\b", re.I
)
UNSUPPORTED = re.compile(
    r"\b(?:no experience|never used|not familiar|without using|"
    r"never worked with|have not used|did not use|no knowledge of|no (?:[\w+#.-]+ ){1,3}skills|interested in|want to learn|plan(?:ned|ning|s)? to|intend(?:ed|s)? to|seeking to learn|exposure to|(?:never|did not|have not|didn.t|haven.t) (?:built|build|developed|develop|trained|train|deployed|deploy|implemented|implement|queried|query))\b", re.I
)
GENERIC_ACTION_TARGET = {
    ("backend", "apis"): r"rest(?:ful)? (?:apis?|endpoints?)|http endpoints?|api endpoints?|crud endpoints?|graphql",
    ("cloud-devops", "monitoring"): r"observability|(?:application|infrastructure|service|system) (?:monitoring|logs?)|logging|grafana|prometheus",
    ("data-analyst", "analysis"): r"(?:business|analytics|sales|weekly|performance) report\w*|reporting dashboard\w*|(?:business|actionable|data) insights|kpis?",
}




# Keep preparation-stage terms independent of scored work. More specific
# integration and ASR evidence in the same resume can still earn credit.
GENERIC_ACTION_TARGET.update({
    ("ai-ml:applied-ai", "integration"): r"(?<!language )model apis?|ai services|inference endpoints?|integrat\w* (?:ai capabilities|ai models|external ai services|llms?|(?:an? )?llm api)",
    ("ai-ml:voice", "asr"): r"speech.to.text|automatic speech recognition|asr|whisper|transcription(?! errors?\b)",
})
CRITERION_ALIASES = {("ai-ml:voice", "tts"): "Speech synthesis", ("ai-ml:ml", "python"): "scikit-learn"}
CLAUSE_BREAK = re.compile(
    r"[\r\n;•]+|(?<=[.!?])\s+|\b(?:but|although|however|then)\b|"
    r",?\s+(?:and\s+)?(?=I (?:am|have no|have not)\b|(?:technical )?skills\s*:)|"
    r"(?:,\s*|\s+and\s+)(?=(?:I\s+)?(?:watched|studied|attended|read|learned|"
    r"observed|planned|hope|plan|did not|never|built|developed|implemented)\b)", re.I
)
EXPOSURE = re.compile(r"\b(?:watched|studied|attended|currently learning|only observed|familiar with)\b|"
                      r"\b(?:my|our) (?:colleague|teammate|instructor)\b", re.I)
PASSIVE_USE = re.compile(r"^\s+(?:was|were) (?:used|deployed|integrated) (?:to|for|in)\s+\w+", re.I)


# Project bullets often put the artifact before its implementation verb.
# Keep both the artifact and its outcome local to the technology mention.
ARTIFACT_USE = re.compile(
    r"^\s+(?:scripts?|services?|apps?|applications?|apis?|endpoints?|pipelines?)\b"
    r"(?:[^,:]{0,45}:\s*(?:implemented|built|validated|tested|deployed)\s+(?:CRUD|REST|requests?|schemas?|routes?|endpoints?|an? API)\b"
    r"|\s+that\s+(?:automated|processed|served|validated|reconciled|generated)\s+\w+)", re.I
)


def match_evidence(pattern, clauses):
    listed = None
    for clause in clauses:
        for match in pattern.finditer(clause):
            before, after = clause[:match.start()], clause[match.end():]
            term = match.group().casefold()
            if term == "attention" and re.match(r"\s+to\b", after, re.I):
                continue
            if term == "react" and (re.search(r"\b(?:i|we|they|can|must)\s+$", before, re.I)
                                    and not re.match(r"\s+(?:components?|hooks?|apps?|framework)\b", after, re.I)):
                continue
            evidence = clause[max(0, match.start()-110):match.end()+110]
            listed = listed or evidence
            # A preceding action may govern a list of tools. An action in
            # a later independent assertion cannot demonstrate this mention.
            action = ACTION.search(before[-95:])
            negated = action and re.search(r"\b(?:never|not|didn.t|haven.t)\s+(?:\w+\s+){0,2}$", before[-95:][:action.start()], re.I)
            directly_used = (action and not negated) or PASSIVE_USE.match(after) or ARTIFACT_USE.match(after)
            if directly_used and not EXPOSURE.search(clause) and len(clause.split()) >= 3:
                return "applied", evidence
    return ("listed", listed) if listed else ("missing", None)


def score_text(role_id, text):
    text = unicodedata.normalize("NFKC", text)
    clauses = [part.strip() for part in CLAUSE_BREAK.split(text) if part.strip() and not UNSUPPORTED.search(part)]
    rows = rubric(role_id)
    for row, (key, _, terms) in zip(rows, DEFINITIONS[role_id]):
        terms = GENERIC_ACTION_TARGET.get((role_id, key), terms)
        canonical = CRITERION_ALIASES.get((role_id, key))
        if canonical:
            terms += "|" + "|".join(map(re.escape, aliases_for_skill(canonical)))
        pattern = re.compile(rf"(?<!\w)(?:{terms})(?!\w)", re.I)
        status, evidence = match_evidence(pattern, clauses)
        credit = {"applied": 1, "listed": 0.5, "missing": 0}[status]
        row.update(points=row["weight"] * credit, evidence=evidence, status=status)
    roadmap = assess(curriculum(role_id, DEFINITIONS[role_id]), clauses, match_evidence)
    learning = learning_context(role_id, roadmap, rows, clauses, match_evidence)
    learning["technologies"] = technology_evidence(clauses, match_evidence)
    return {"profile_id": role_id, "score": sum(row["points"] for row in rows), "criteria": rows,
            "roadmap": roadmap, "learning": learning}
