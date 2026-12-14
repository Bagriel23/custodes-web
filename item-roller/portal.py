"""Serve a mesa e sua API para o proxy do Salão da Guilda."""
from pathlib import Path

from fastapi.staticfiles import StaticFiles

from backend.app import app

roller = Path(__file__).resolve().parent / "frontend" / "dist" / "roletas"
app.mount("/roletas", StaticFiles(directory=roller, html=True), name="roletas")
