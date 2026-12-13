from pydantic import BaseModel, Field, field_validator


class UpdateProfileRequest(BaseModel):
    bio: str | None = Field(default=None, max_length=200)
    avatar_url: str | None = Field(default=None, max_length=500)

    @field_validator("bio")
    @classmethod
    def normalize_bio(cls, v: str | None) -> str | None:
        if v == "":
            return None
        return v

    @field_validator("avatar_url")
    @classmethod
    def validate_avatar_url(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return None
        if not (v.startswith("https://") or v.startswith("http://")):
            raise ValueError("avatar_url must start with https:// or http://")
        return v
