from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "sqlite:///./labbench.db"
    secret_key: str = "dev-secret-change-in-production-min-32-chars"
    access_token_expire_minutes: int = 720
    frontend_origin: str = "http://localhost:5173"
    public_app_url: str = "http://localhost:5173"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
