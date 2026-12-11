import unittest

from app.profile_matching import score_text


def status(role, criterion, text):
    rows = score_text(role, text)["criteria"]
    return next(row["status"] for row in rows if row["id"] == criterion)


class EvidenceRegression(unittest.TestCase):
    def test_practical_evidence(self):
        for expected, texts in {
            "applied": ["Built a REST API using Python.", "Implemented data processing scripts using Python.",
                        "For a course project, I built a Python weather dashboard.",
                        "Python was used to automate payroll reconciliation.",
                        "Built an API using Python and PostgreSQL."],
            "listed": ["Skills: Python.", "Watched a Python lecture.",
                       "Built a community garden and watched a Python lecture.",
                       "Familiar with Python but no practical experience.", "Currently learning Python.",
                       "Built a garden. Python", "Projects: built a garden.\nSkills: Python, Python, Python",
                       "Built a garden, then attended a Python seminar.",
                       "My colleague implemented Python scripts."],
            "missing": ["No experience with Python.", "Planned to build a Python application.",
                        "Built an application without mentioning its implementation language."],
        }.items():
            for text in texts:
                with self.subTest(text=text):
                    self.assertEqual(status("backend", "language", text), expected)
        result = score_text("backend", "Built a Java application and studied Python.")
        self.assertIn("Java", result["criteria"][0]["evidence"])
        self.assertEqual(status("data-engineer", "python", "Built a Java application and studied Python."), "listed")

    def test_original_vectors(self):
        words = ["Whisper", "speech synthesis", "speaker diarization", "WebRTC"]
        action = lambda w: f"Implemented {w} for the student project and documented the results."
        for text, points in [("\n".join(map(action, words)), 100), (action(words[0])+"\nSkills: speech synthesis", 42.5),
                             ("Skills: "+", ".join(words), 50)]:
            with self.subTest(text=text):
                self.assertEqual(score_text("ai-ml:voice", text)["score"], points)
        for role, text, points in [
            ("frontend", "I react calmly when plans change.", 0),
            ("ai-ml:ml", "Implemented sklearn pipelines for forecasts.", 15),
            ("ai-ml:nlp", "Strong attention to detail.", 0),
            ("data-scientist", "I plan to use Python to forecast demand.", 0),
            ("data-analyst", "I have no SQL skills.", 0),
            ("ai-ml:applied-ai", "Implemented LLM API for a student project.", 0),
            ("ai-ml:voice", "Implemented transcription errors for a student project.", 0),
        ]:
            with self.subTest(role=role):
                self.assertEqual(score_text(role, text)["score"], points)

    def test_conflicting_mlops_expectation_qa154(self):
        # QA-081 explicitly requires the same isolated CI/CD implementation to earn 30 points.
        self.assertEqual(score_text("ai-ml:mlops", "Implemented CI/CD for a student project.")["score"], 0)

    def test_technology_boundaries(self):
        for term in ["TTS", "text-to-speech", "speech synthesis"]:
            self.assertEqual(status("ai-ml:voice", "tts", "Skills: "+term), "listed")
        for role, key, phrase in [("ai-ml:voice","tts","speech recognition"), ("backend","language","JavaScript"),
                                  ("ai-ml:agents","tools","LLM API")]:
            self.assertEqual(status(role,key,phrase),"missing")
        from app.skill_normalizer import get_canonical_skill
        for left,right in [("SQL","MySQL"),("machine learning","deep learning")]:
            self.assertNotEqual(get_canonical_skill(left),get_canonical_skill(right))


class ProjectWordingTests(unittest.TestCase):
    def test_backend_projects_and_exposure(self):
        cases = [
            ("Developed a RESTful API using Python and FastAPI for room bookings.", ("applied", "applied")),
            ("FastAPI service for room bookings: implemented CRUD endpoints and validated requests with Pydantic.", ("applied", "applied")),
            ("Python scripts that automated weekly invoice reconciliation.", ("applied", "missing")),
            ("Maintained a FastAPI service and implemented REST endpoints for room bookings.", ("applied", "applied")),
            ("Built a community garden and watched a Python lecture.", ("listed", "missing")),
            ("FastAPI service: tested garden soil.", ("listed", "missing")),
            ("Planned to build a FastAPI service with REST endpoints.", ("missing", "missing")),
            ("Skills: Python, REST APIs, FastAPI.", ("listed", "listed")),
            ("Watched a lecture. Built a booking site.", ("missing", "missing")),
        ]
        for text, expected in cases:
            with self.subTest(text=text):
                self.assertEqual(tuple(status("backend", key, text) for key in ("language", "apis")), expected)
