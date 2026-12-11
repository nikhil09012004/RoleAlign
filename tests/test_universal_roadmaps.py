"""Run the universal scheduler against 85 deterministic résumé fixtures."""
import json
from pathlib import Path
import subprocess
from unittest import TestCase
from unittest.mock import patch

from app.profile_matching import DEFINITIONS, score_text
from test_learning_assessment import RECENT_ANALYST, REFERENCE


# One practical artifact and two independently named competencies per role.
FIXTURES = {
    "full-stack": ("web application", "React", "PostgreSQL"),
    "sales": ("outreach campaign", "lead generation", "sales reports"),
    "backend": ("REST API", "FastAPI", "pytest"),
    "qa": ("automated test suite", "Playwright", "test cases"),
    "data-scientist": ("predictive model", "data cleaning", "cross-validation"),
    "data-analyst": ("Power BI dashboard", "SQL", "pivot tables"),
    "data-engineer": ("ETL pipeline", "SQL", "Airflow"),
    "cloud-devops": ("deployment pipeline", "Docker", "Terraform"),
    "frontend": ("React application", "JavaScript", "media queries"),
    "ai-ml:applied-ai": ("LLM-powered application", "Python", "evals"),
    "ai-ml:rag": ("RAG system", "document chunking", "vector search"),
    "ai-ml:agents": ("agent workflow", "function calling", "state management"),
    "ai-ml:nlp": ("text classifier", "tokenization", "Hugging Face"),
    "ai-ml:voice": ("voice assistant", "Whisper", "speech synthesis"),
    "ai-ml:vision": ("object detector", "OpenCV", "mean average precision"),
    "ai-ml:ml": ("machine learning model", "feature engineering", "cross-validation"),
    "ai-ml:mlops": ("model deployment pipeline", "Docker", "model drift"),
}
CHECK = Path(__file__).with_name("universal_roadmaps.mjs")


def check_roadmaps():
    assert set(FIXTURES) == set(DEFINITIONS)
    matrix = {}
    for role, (artifact, first, second) in FIXTURES.items():
        fixtures = {
            "beginner": "",
            "listed": f"Skills: {artifact}, {first}, {second}, {first}, {second}.",
            "partial": f"Built a {artifact} for a class project and documented its behavior.",
            "strong": f"Built a {artifact} for a class project. Implemented {first} for the project. Tested {second} on sample inputs.",
            "unrelated": "Built a model railway and organized a community poetry reading.",
        }
        matrix[role] = {}
        for name, text in fixtures.items():
            result = score_text(role, text)
            with patch("app.profile_matching.learning_context", return_value={}):
                baseline = score_text(role, text)
            assert result["score"] == baseline["score"]
            assert result["criteria"] == baseline["criteria"]
            assert result["roadmap"] == baseline["roadmap"]
            matrix[role][name] = result
    run = subprocess.run(
        ["node", str(CHECK)],
        input=json.dumps({"matrix": matrix, "reference": score_text("data-analyst", REFERENCE),
                          "recent": score_text("data-analyst", RECENT_ANALYST)}),
        text=True, encoding="utf-8", capture_output=True,
    )
    if run.returncode:
        raise AssertionError(run.stderr)
    return run.stdout


class UniversalRoadmapTests(TestCase):
    def test_five_profiles_per_role(self):
        self.assertIn("85 fixtures passed", check_roadmaps())


if __name__ == "__main__":
    print(check_roadmaps(), end="")
