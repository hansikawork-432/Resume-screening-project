import json
import logging
import os
import re
import sqlite3
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pdfplumber
import pytesseract
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from PIL import Image, UnidentifiedImageError
from starlette.concurrency import run_in_threadpool

from .database import connect_database, get_database, initialize_database, storage_root
from .schemas import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    ResumeDraftRequest,
    RoleMatchRequest,
    SettingsUpdateRequest,
)
from .security import (
    SESSION_COOKIE_NAME,
    create_session_token,
    hash_password,
    jwt_secret,
    read_session_token,
    verify_password,
)
from .utils import analyze_resume_bytes


logger = logging.getLogger(__name__)
MAX_RESUME_SIZE = 10 * 1024 * 1024
MAX_PHOTO_SIZE = 5 * 1024 * 1024
ALLOWED_IMAGE_FORMATS = {
    "JPEG": ("image/jpeg", ".jpg"),
    "PNG": ("image/png", ".png"),
    "WEBP": ("image/webp", ".webp"),
}
ROLE_SKILLS = {
    "software developer": ["python", "java", "sql", "docker", "git"],
    "frontend developer": ["javascript", "react", "html", "css", "git"],
    "backend developer": ["python", "java", "sql", "docker", "aws"],
    "full stack developer": ["javascript", "react", "node", "sql", "git"],
    "python developer": ["python", "sql", "django", "flask", "git"],
    "data analyst": ["python", "sql", "excel", "pandas", "tableau"],
    "ai/ml engineer": ["python", "machine", "learning", "pytorch", "nlp"],
}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def allowed_origins() -> list[str]:
    configured = os.environ.get("CAREERLENS_ALLOWED_ORIGINS")
    if not configured:
        return ["http://localhost:3000", "http://127.0.0.1:3000"]
    return [origin.strip().rstrip("/") for origin in configured.split(",") if origin.strip()]


def cookie_secure() -> bool:
    return os.environ.get("CAREERLENS_COOKIE_SECURE", "false").strip().lower() == "true"


@asynccontextmanager
async def lifespan(_: FastAPI):
    jwt_secret()
    initialize_database()
    yield


app = FastAPI(title="CareerLens Resume Screening System", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type"],
)


def public_user(user: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": user["id"],
        "email": user["email"],
        "full_name": user["full_name"],
        "phone": user["phone"],
        "location": user["location"],
        "preferred_field": user["preferred_field"],
        "has_profile_photo": bool(user["profile_photo_name"]),
        "created_at": user["created_at"],
        "updated_at": user["updated_at"],
    }


def set_session_cookie(response: Response, user_id: str) -> None:
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=create_session_token(user_id),
        httponly=True,
        secure=cookie_secure(),
        samesite="lax",
        max_age=8 * 60 * 60,
        path="/",
    )


def get_current_user(
    request: Request,
    connection: sqlite3.Connection = Depends(get_database),
) -> sqlite3.Row:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    user_id = read_session_token(token) if token else None
    if not user_id:
        raise HTTPException(
            status_code=401,
            detail="Sign in to access this resource.",
            headers={"WWW-Authenticate": "Cookie"},
        )
    user = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if user is None:
        raise HTTPException(status_code=401, detail="Your session is no longer valid.")
    return user


def validate_email(email: str) -> str:
    normalized = email.strip().lower()
    if len(normalized) > 254 or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", normalized):
        raise HTTPException(status_code=422, detail="Enter a valid email address.")
    return normalized


def safe_filename(filename: str | None) -> str:
    candidate = (filename or "resume").replace("\\", "/").split("/")[-1].strip()
    if not candidate or candidate in {".", ".."}:
        return "resume"
    return candidate[:180]


def validate_image(data: bytes, max_bytes: int) -> tuple[str, str]:
    if not data or len(data) > max_bytes:
        raise HTTPException(status_code=413, detail="The image is empty or exceeds the size limit.")
    try:
        with Image.open(__import__("io").BytesIO(data)) as image:
            image.verify()
            image_format = image.format
            width, height = image.size
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(status_code=415, detail="Upload a valid JPEG, PNG, or WebP image.")
    if image_format not in ALLOWED_IMAGE_FORMATS or width * height > 40_000_000:
        raise HTTPException(status_code=415, detail="Upload a supported image under 40 megapixels.")
    return ALLOWED_IMAGE_FORMATS[image_format]


async def read_resume_upload(upload: UploadFile) -> tuple[bytes, str, str]:
    filename = safe_filename(upload.filename)
    data = await upload.read(MAX_RESUME_SIZE + 1)
    if not data:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")
    if len(data) > MAX_RESUME_SIZE:
        raise HTTPException(status_code=413, detail="Resume files must be 10 MB or smaller.")

    extension = Path(filename).suffix.lower()
    if extension == ".pdf" and data.startswith(b"%PDF-"):
        if upload.content_type not in {"application/pdf", "application/octet-stream"}:
            raise HTTPException(status_code=415, detail="The PDF file type does not match its content.")
        return data, "application/pdf", ".pdf"
    image_type, image_extension = validate_image(data, MAX_RESUME_SIZE)
    if extension not in {image_extension, ".jpeg" if image_extension == ".jpg" else image_extension}:
        raise HTTPException(status_code=415, detail="Upload a PDF, JPEG, PNG, or WebP resume.")
    if upload.content_type not in {image_type, "application/octet-stream"}:
        raise HTTPException(status_code=415, detail="The image file type does not match its content.")
    return data, image_type, image_extension


def report_payload(report: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": report["id"],
        "resume_id": report["resume_id"],
        "filename": report["original_filename"] if "original_filename" in report.keys() else None,
        "score": report["score"],
        "experience_years": report["experience_years"],
        "matched_keywords": json.loads(report["matched_keywords_json"]),
        "missing_keywords": json.loads(report["missing_keywords_json"]),
        "resume_preview": report["resume_preview"],
        "scoring_method": report["scoring_method"],
        "created_at": report["created_at"],
    }


@app.get("/")
def home() -> dict[str, str]:
    return {"message": "CareerLens Resume Screening System is running"}


@app.post("/auth/register", status_code=201)
def register(
    payload: RegisterRequest,
    response: Response,
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    email = validate_email(payload.email)
    full_name = payload.full_name.strip()
    if not full_name:
        raise HTTPException(status_code=422, detail="Full name cannot be blank.")
    user_id = str(uuid.uuid4())
    timestamp = utc_now()
    try:
        connection.execute(
            """INSERT INTO users (id, email, full_name, password_hash, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (user_id, email, full_name, hash_password(payload.password), timestamp, timestamp),
        )
        connection.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    user = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    set_session_cookie(response, user_id)
    return {"user": public_user(user)}


@app.post("/auth/login")
def login(
    payload: LoginRequest,
    response: Response,
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    email = validate_email(payload.email)
    user = connection.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if user is None or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    set_session_cookie(response, user["id"])
    return {"user": public_user(user)}


@app.post("/auth/logout")
def logout(response: Response) -> dict[str, str]:
    response.delete_cookie(
        SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=cookie_secure(),
        samesite="lax",
    )
    return {"message": "You have been signed out."}


@app.get("/auth/me")
def current_session(user: sqlite3.Row = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": public_user(user)}


@app.get("/profile")
def get_profile(user: sqlite3.Row = Depends(get_current_user)) -> dict[str, Any]:
    return public_user(user)


@app.patch("/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    values = payload.model_dump(exclude_unset=True)
    if "full_name" in values:
        values["full_name"] = values["full_name"].strip() if values["full_name"] else ""
        if not values["full_name"]:
            raise HTTPException(status_code=422, detail="Full name cannot be blank.")
    if any(value is None for value in values.values()):
        raise HTTPException(status_code=422, detail="Profile fields cannot be null.")
    if values:
        assignments = ", ".join(f"{key} = ?" for key in values)
        params = list(values.values()) + [utc_now(), user["id"]]
        connection.execute(
            f"UPDATE users SET {assignments}, updated_at = ? WHERE id = ?", params
        )
        connection.commit()
    updated = connection.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
    return public_user(updated)


@app.post("/profile/photo")
async def upload_profile_photo(
    photo: UploadFile = File(...),
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    data = await photo.read(MAX_PHOTO_SIZE + 1)
    media_type, extension = validate_image(data, MAX_PHOTO_SIZE)
    photo_name = f"{uuid.uuid4().hex}{extension}"
    photo_directory = storage_root() / "profile"
    photo_directory.mkdir(parents=True, exist_ok=True)
    photo_path = photo_directory / photo_name
    photo_path.write_bytes(data)
    connection.execute(
        "UPDATE users SET profile_photo_name = ?, updated_at = ? WHERE id = ?",
        (photo_name, utc_now(), user["id"]),
    )
    connection.commit()
    return {"photo_url": "/profile/photo", "media_type": media_type}


@app.get("/profile/photo")
def get_profile_photo(
    user: sqlite3.Row = Depends(get_current_user),
) -> FileResponse:
    photo_name = user["profile_photo_name"]
    if not photo_name:
        raise HTTPException(status_code=404, detail="No profile photo has been uploaded.")
    photo_path = (storage_root() / "profile" / photo_name).resolve()
    if photo_path.parent != (storage_root() / "profile").resolve() or not photo_path.is_file():
        raise HTTPException(status_code=404, detail="Profile photo not found.")
    media_type = next(
        (kind for kind, extension in ALLOWED_IMAGE_FORMATS.values() if photo_path.suffix == extension),
        "application/octet-stream",
    )
    return FileResponse(photo_path, media_type=media_type, headers={"Cache-Control": "private, no-store"})


@app.get("/resumes")
def list_resumes(
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, list[dict[str, Any]]]:
    rows = connection.execute(
        """SELECT id, original_filename, source, created_at FROM resumes
           WHERE user_id = ? ORDER BY created_at DESC""",
        (user["id"],),
    ).fetchall()
    return {"resumes": [dict(row) for row in rows]}


@app.post("/resumes", status_code=201)
def save_resume_draft(
    payload: ResumeDraftRequest,
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    career_role = payload.career_role.strip()
    if not career_role:
        raise HTTPException(status_code=422, detail="Choose a career role for this draft.")
    details_json = json.dumps(payload.details)
    if len(details_json.encode("utf-8")) > 100_000:
        raise HTTPException(status_code=413, detail="Resume draft details exceed the 100 KB limit.")
    resume_id = str(uuid.uuid4())
    title = f"{career_role} resume draft"
    timestamp = utc_now()
    connection.execute(
        """INSERT INTO resumes
           (id, user_id, original_filename, source, resume_json, created_at)
           VALUES (?, ?, ?, 'builder', ?, ?)""",
        (resume_id, user["id"], title, details_json, timestamp),
    )
    connection.commit()
    return {
        "id": resume_id,
        "career_role": career_role,
        "details": payload.details,
        "source": "builder",
        "created_at": timestamp,
    }


@app.post("/resumes/analyze", status_code=201)
async def analyze_and_save_resume(
    job_description: str = Form(..., min_length=1, max_length=50_000),
    resume: UploadFile = File(...),
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    job_description = job_description.strip()
    if not job_description:
        raise HTTPException(status_code=422, detail="Job description cannot be blank.")
    file_bytes, media_type, extension = await read_resume_upload(resume)
    try:
        result = await run_in_threadpool(analyze_resume_bytes, file_bytes, job_description)
    except pytesseract.TesseractNotFoundError:
        raise HTTPException(
            status_code=503,
            detail="Image analysis requires the free Tesseract OCR application. Install it or upload a text-based PDF.",
        )
    except (pdfplumber.pdfminer.pdfparser.PDFSyntaxError, UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=422, detail="The resume could not be read. Try a valid PDF or image.")
    if result.get("error"):
        raise HTTPException(status_code=422, detail=result["error"])

    resume_id = str(uuid.uuid4())
    report_id = str(uuid.uuid4())
    timestamp = utc_now()
    original_filename = safe_filename(resume.filename)
    stored_filename = f"{uuid.uuid4().hex}{extension}"
    resume_directory = storage_root() / "resumes"
    resume_directory.mkdir(parents=True, exist_ok=True)
    stored_path = resume_directory / stored_filename
    stored_path.write_bytes(file_bytes)
    try:
        with connection:
            connection.execute(
                """INSERT INTO resumes
                   (id, user_id, original_filename, stored_filename, media_type, source, created_at)
                   VALUES (?, ?, ?, ?, ?, 'upload', ?)""",
                (resume_id, user["id"], original_filename, stored_filename, media_type, timestamp),
            )
            connection.execute(
                """INSERT INTO analysis_reports
                   (id, user_id, resume_id, job_description, score, experience_years,
                    matched_keywords_json, missing_keywords_json, resume_preview,
                    scoring_method, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    report_id,
                    user["id"],
                    resume_id,
                    job_description,
                    result["score"],
                    result["experience_years"],
                    json.dumps(result["matched_keywords"]),
                    json.dumps(result["missing_keywords"]),
                    result["resume_preview"],
                    result["scoring_method"],
                    timestamp,
                ),
            )
    except sqlite3.Error as error:
        stored_path.unlink(missing_ok=True)
        logger.exception("Could not save analysis report")
        raise HTTPException(status_code=500, detail="The analysis completed but could not be saved.") from error
    return {
        "id": report_id,
        "resume_id": resume_id,
        "filename": original_filename,
        **result,
        "created_at": timestamp,
    }


@app.get("/resumes/{resume_id}")
def get_resume(
    resume_id: str,
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    row = connection.execute(
        """SELECT id, original_filename, source, resume_json, created_at
           FROM resumes WHERE id = ? AND user_id = ?""",
        (resume_id, user["id"]),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Resume not found.")
    result = dict(row)
    result["details"] = json.loads(result.pop("resume_json")) if result["resume_json"] else None
    return result


@app.get("/resumes/{resume_id}/download")
def download_resume(
    resume_id: str,
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> FileResponse:
    row = connection.execute(
        """SELECT original_filename, stored_filename, media_type FROM resumes
           WHERE id = ? AND user_id = ? AND source = 'upload'""",
        (resume_id, user["id"]),
    ).fetchone()
    if row is None or not row["stored_filename"]:
        raise HTTPException(status_code=404, detail="Uploaded resume not found.")
    resume_directory = (storage_root() / "resumes").resolve()
    file_path = (resume_directory / row["stored_filename"]).resolve()
    if file_path.parent != resume_directory or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Uploaded resume file not found.")
    return FileResponse(
        file_path,
        media_type=row["media_type"],
        filename=row["original_filename"],
        headers={"Cache-Control": "private, no-store"},
    )


@app.get("/history")
def list_analysis_history(
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, list[dict[str, Any]]]:
    rows = connection.execute(
        """SELECT a.*, r.original_filename FROM analysis_reports a
           LEFT JOIN resumes r ON r.id = a.resume_id
           WHERE a.user_id = ? ORDER BY a.created_at DESC""",
        (user["id"],),
    ).fetchall()
    return {"reports": [report_payload(row) for row in rows]}


@app.get("/history/{report_id}")
def get_analysis_report(
    report_id: str,
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    row = connection.execute(
        """SELECT a.*, r.original_filename FROM analysis_reports a
           LEFT JOIN resumes r ON r.id = a.resume_id
           WHERE a.id = ? AND a.user_id = ?""",
        (report_id, user["id"]),
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Analysis report not found.")
    return report_payload(row)


@app.post("/roles/match")
def match_role(
    payload: RoleMatchRequest,
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    normalized_role = payload.role.strip().casefold()
    required_skills = ROLE_SKILLS.get(normalized_role)
    if required_skills is None:
        raise HTTPException(status_code=422, detail="Select a supported role.")
    report = connection.execute(
        """SELECT matched_keywords_json FROM analysis_reports
           WHERE user_id = ? ORDER BY created_at DESC LIMIT 1""",
        (user["id"],),
    ).fetchone()
    matched_resume_skills = (
        {word.casefold() for word in json.loads(report["matched_keywords_json"])}
        if report
        else set()
    )
    matching = [skill for skill in required_skills if skill in matched_resume_skills]
    missing = [skill for skill in required_skills if skill not in matched_resume_skills]
    compatibility = round(len(matching) / len(required_skills) * 100) if report else None
    return {
        "role": payload.role.strip(),
        "required_skills": required_skills,
        "matching_skills": matching,
        "missing_skills": missing,
        "compatibility_score": compatibility,
        "scoring_method": "Rule-based skill overlap against the most recent saved analysis",
    }


@app.get("/analytics")
def get_analytics(
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    rows = connection.execute(
        """SELECT id, score, experience_years, created_at
           FROM analysis_reports WHERE user_id = ? ORDER BY created_at ASC""",
        (user["id"],),
    ).fetchall()
    return {
        "analysis_count": len(rows),
        "history": [
            {
                "id": row["id"],
                "score": row["score"],
                "experience_years": row["experience_years"],
                "created_at": row["created_at"],
            }
            for row in rows
        ],
    }


@app.get("/settings")
def get_settings(user: sqlite3.Row = Depends(get_current_user)) -> dict[str, Any]:
    return {"settings": json.loads(user["settings_json"])}


@app.patch("/settings")
def update_settings(
    payload: SettingsUpdateRequest,
    user: sqlite3.Row = Depends(get_current_user),
    connection: sqlite3.Connection = Depends(get_database),
) -> dict[str, Any]:
    current_settings = json.loads(user["settings_json"])
    current_settings.update(payload.settings)
    connection.execute(
        "UPDATE users SET settings_json = ?, updated_at = ? WHERE id = ?",
        (json.dumps(current_settings), utc_now(), user["id"]),
    )
    connection.commit()
    return {"settings": current_settings}


@app.get("/screening-info")
def screening_info(user: sqlite3.Row = Depends(get_current_user)) -> dict[str, str]:
    return {
        "analysis_type": "rule_based",
        "scoring_method": "Keyword overlap and experience heuristic",
        "message": "This project does not call an AI model or paid API.",
    }


@app.post("/screen")
async def screen_resume(
    job_description: str = Form(..., min_length=1, max_length=50_000),
    resume: UploadFile = File(...),
) -> dict[str, Any]:
    """Keep the original unauthenticated endpoint for existing integrations."""
    job_description = job_description.strip()
    if not job_description:
        raise HTTPException(status_code=422, detail="Job description cannot be blank.")
    file_bytes, _, _ = await read_resume_upload(resume)
    try:
        result = await run_in_threadpool(analyze_resume_bytes, file_bytes, job_description)
    except pytesseract.TesseractNotFoundError:
        raise HTTPException(status_code=503, detail="Image analysis requires the Tesseract OCR application.")
    except (pdfplumber.pdfminer.pdfparser.PDFSyntaxError, UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(status_code=422, detail="The resume could not be read. Try a valid PDF or image.")
    if result.get("error"):
        raise HTTPException(status_code=422, detail=result["error"])
    return result
