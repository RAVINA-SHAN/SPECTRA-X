"""All settings come from environment variables. No secrets in code."""
import os


class Settings:
    def __init__(self) -> None:
        self.env = os.getenv("APP_ENV", "development")
        self.api_key = os.getenv("API_KEY", "")
        url = os.getenv("DATABASE_URL", "sqlite:///./spectra_x.db")
        # Hosts usually hand out postgres:// URLs; SQLAlchemy needs the driver name.
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                url = "postgresql+psycopg://" + url[len(prefix):]
        self.database_url = url
        self.cors_origins = [o for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o]
        self.allow_demo = os.getenv("ALLOW_DEMO", "false").lower() == "true"
        # "per_sample": Eb/N0 = SNR + 10log10(SPS / bits per symbol). "off": no cross-check.
        self.reference_check = os.getenv("REFERENCE_CHECK", "per_sample")
        if self.env == "production" and not self.api_key:
            raise RuntimeError("API_KEY must be set when APP_ENV=production")


settings = Settings()
