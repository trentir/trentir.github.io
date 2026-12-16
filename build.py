"""Build the standalone, offline Languagochi game page."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "src" / "game"
OUTPUT = ROOT / "index.html"


def build():
    template = (SOURCE / "game.html").read_text(encoding="utf-8")
    styles = (SOURCE / "game.css").read_text(encoding="utf-8")
    modules = [
        "events", "art", "state", "language", "views", "start-screen",
        "simulation", "answers", "exercise-view", "summary-view", "start",
    ]
    scripts = "\n\n".join(
        (SOURCE / f"{name}.js").read_text(encoding="utf-8")
        for name in modules
    )
    page = template.replace(
        "<!-- GAME_STYLES -->", f"<style>\n{styles}\n</style>"
    ).replace(
        "<!-- GAME_SCRIPTS -->", f"<script>\n{scripts}\n</script>"
    )
    OUTPUT.write_text(page + "\n", encoding="utf-8")


if __name__ == "__main__":
    build()
