from typing import Any

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=10, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    phone: str | None = Field(default=None, max_length=40)
    location: str | None = Field(default=None, max_length=160)
    preferred_field: str | None = Field(default=None, max_length=120)


class ResumeDraftRequest(BaseModel):
    career_role: str = Field(min_length=1, max_length=120)
    details: dict[str, Any] = Field(default_factory=dict)


class RoleMatchRequest(BaseModel):
    role: str = Field(min_length=1, max_length=120)


class SettingsUpdateRequest(BaseModel):
    settings: dict[str, bool]
