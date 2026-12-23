import io
import os
import secrets
import tempfile
import unittest
from contextlib import ExitStack
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app


def build_text_pdf(text: str) -> bytes:
    content = f"BT /F1 14 Tf 50 750 Td ({text}) Tj ET".encode("ascii")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
        b"<< /Length " + str(len(content)).encode("ascii") + b" >>\nstream\n"
        + content + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    document = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for index, obj in enumerate(objects, start=1):
        offsets.append(len(document))
        document.extend(f"{index} 0 obj\n".encode("ascii"))
        document.extend(obj)
        document.extend(b"\nendobj\n")
    xref_offset = len(document)
    document.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    document.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        document.extend(f"{offset:010d} 00000 n \n".encode("ascii"))
    document.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_offset}\n%%EOF\n".encode("ascii")
    )
    return bytes(document)


class CareerLensApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.environment = ExitStack()
        self.environment.enter_context(
            patch.dict(
                os.environ,
                {
                    "CAREERLENS_JWT_SECRET": secrets.token_urlsafe(48),
                    "CAREERLENS_DB_PATH": os.path.join(self.temp_dir.name, "test.sqlite3"),
                    "CAREERLENS_STORAGE_PATH": os.path.join(self.temp_dir.name, "uploads"),
                },
            )
        )
        self.client = TestClient(app)
        self.client.__enter__()

    def tearDown(self):
        self.client.__exit__(None, None, None)
        self.environment.close()
        self.temp_dir.cleanup()

    def register(self, email: str, name: str = "Test User"):
        return self.client.post(
            "/auth/register",
            json={"full_name": name, "email": email, "password": "valid-password-123"},
        )

    def test_registration_login_logout_and_duplicate_email(self):
        response = self.register("Student@Example.com")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["user"]["email"], "student@example.com")
        self.assertNotIn("password_hash", response.json()["user"])
        self.assertTrue(response.cookies.get("careerlens_session"))
        self.assertIn("httponly", response.headers["set-cookie"].lower())

        duplicate = self.register("student@example.com")
        self.assertEqual(duplicate.status_code, 409)

        self.client.post("/auth/logout")
        invalid_login = self.client.post(
            "/auth/login",
            json={"email": "student@example.com", "password": "incorrect-password"},
        )
        self.assertEqual(invalid_login.status_code, 401)

        login = self.client.post(
            "/auth/login",
            json={"email": "STUDENT@example.com", "password": "valid-password-123"},
        )
        self.assertEqual(login.status_code, 200)
        profile = self.client.get("/profile")
        self.assertEqual(profile.json()["full_name"], "Test User")

    def test_private_routes_require_session_and_profile_is_account_scoped(self):
        self.assertEqual(self.client.get("/history").status_code, 401)
        self.register("one@example.com", "Account One")
        first_profile = self.client.patch("/profile", json={"location": "Wellington"})
        self.assertEqual(first_profile.status_code, 200)
        self.assertEqual(first_profile.json()["location"], "Wellington")
        image_buffer = io.BytesIO()
        Image.new("RGB", (2, 2), color="purple").save(image_buffer, format="PNG")
        photo = self.client.post(
            "/profile/photo",
            files={"photo": ("profile.png", image_buffer.getvalue(), "image/png")},
        )
        self.assertEqual(photo.status_code, 200)
        self.assertEqual(self.client.get("/profile/photo").status_code, 200)
        draft = self.client.post(
            "/resumes",
            json={"career_role": "Frontend Developer", "details": {"skills": "React"}},
        )
        self.assertEqual(draft.status_code, 201)
        self.assertEqual(self.client.get(f"/resumes/{draft.json()['id']}").json()["source"], "builder")
        preferences = self.client.patch(
            "/settings", json={"settings": {"analysis_reminders": True}}
        )
        self.assertTrue(preferences.json()["settings"]["analysis_reminders"])

        second_client = TestClient(app)
        with second_client:
            response = second_client.post(
                "/auth/register",
                json={
                    "full_name": "Account Two",
                    "email": "two@example.com",
                    "password": "valid-password-456",
                },
            )
            self.assertEqual(response.status_code, 201)
            self.assertEqual(second_client.get("/history").json()["reports"], [])
            self.assertEqual(second_client.get("/profile").json()["location"], "")

    def test_authenticated_resume_analysis_is_saved_and_isolated(self):
        response = self.register("owner@example.com")
        self.assertEqual(response.status_code, 201)
        pdf = build_text_pdf("Python React Docker 3 years experience")
        analysis = self.client.post(
            "/resumes/analyze",
            data={"job_description": "Python React Docker developer"},
            files={"resume": ("candidate.pdf", pdf, "application/pdf")},
        )
        self.assertEqual(analysis.status_code, 201, analysis.text)
        report = analysis.json()
        self.assertGreater(report["score"], 0)
        self.assertEqual(report["scoring_method"], "Rule-based keyword overlap and experience heuristic")
        self.assertTrue(report["resume_id"])
        self.assertEqual(len(self.client.get("/history").json()["reports"]), 1)
        self.assertEqual(self.client.get("/analytics").json()["analysis_count"], 1)
        role_match = self.client.post("/roles/match", json={"role": "Software Developer"})
        self.assertEqual(role_match.status_code, 200)
        self.assertIn("python", role_match.json()["matching_skills"])
        self.assertEqual(
            self.client.get(f"/resumes/{report['resume_id']}/download").status_code,
            200,
        )

        other_client = TestClient(app)
        with other_client:
            other_client.post(
                "/auth/register",
                json={
                    "full_name": "Other User",
                    "email": "other@example.com",
                    "password": "another-password-789",
                },
            )
            self.assertEqual(other_client.get("/history").json()["reports"], [])
            self.assertEqual(other_client.get(f"/history/{report['id']}").status_code, 404)
            self.assertEqual(
                other_client.get(f"/resumes/{report['resume_id']}/download").status_code,
                404,
            )

    def test_invalid_upload_is_rejected_and_legacy_screen_remains_available(self):
        self.register("upload@example.com")
        invalid_file = {"resume": ("fake.pdf", b"not a pdf", "application/pdf")}
        form_data = {"job_description": "Python engineer"}
        self.assertEqual(
            self.client.post("/resumes/analyze", data=form_data, files=invalid_file).status_code,
            415,
        )

        pdf = build_text_pdf("Python React developer")
        legacy = self.client.post(
            "/screen",
            data=form_data,
            files={"resume": ("legacy.pdf", pdf, "application/pdf")},
        )
        self.assertEqual(legacy.status_code, 200, legacy.text)
        self.assertIn("scoring_method", legacy.json())
        self.assertEqual(self.client.get("/history").json()["reports"], [])


if __name__ == "__main__":
    unittest.main()
