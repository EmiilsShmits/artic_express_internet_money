"""Settings of the agent process. Keys come from the environment (or the project's .env when run locally). Never printed."""
import os
import pathlib


def load_env() -> None:
    """Local runs: read the project's .env. On the server the service manager passes the same names in."""
    path = pathlib.Path(__file__).resolve().parents[2] / ".env"
    if not path.exists():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        name = name.replace("export ", "").strip()
        value = value.split(" #", 1)[0].strip().strip('"').strip("'")
        if value:
            os.environ.setdefault(name, value)


load_env()


def number(name: str, fallback: float) -> float:
    try:
        value = float(os.environ.get(name, ""))
        return value if value > 0 else fallback
    except ValueError:
        return fallback


PORT = int(number("AGENT_PORT", 8700))

# The fast model does the research rounds (many cheap calls). The final model orders the plan.
VERDA_BASE_URL = os.environ.get("VERDA_INFERENCE_BASE_URL", "https://inference.verda.com/v1")
FAST_MODEL = os.environ.get("CHECKUP_FAST_MODEL", "deepseek-4-1-flash-1017")
FINAL_MODEL = os.environ.get("CHECKUP_FINAL_MODEL") or os.environ.get("ANTHROPIC_MODEL") or "claude-opus-5-5"

# Limits. A specialist that runs out is told so by its tools and wraps up with what it has.
WEB_CALLS_PER_SPECIALIST = int(number("CHECKUP_WEB_CALLS", 14))
FINDINGS_PER_SPECIALIST = int(number("CHECKUP_FINDINGS", 4))
RESEARCH_SECONDS = number("CHECKUP_RESEARCH_SECONDS", 75)  # after this the tools say "time is up"
TOTAL_SECONDS = number("CHECKUP_TOTAL_SECONDS", 150)  # after this the run is stopped and what exists is returned
MAX_MODEL_CALLS = int(number("CHECKUP_MODEL_CALLS", 120))
KEENABLE_IN_FLIGHT = int(number("CHECKUP_KEENABLE_IN_FLIGHT", 6))
PAGE_CHARS = int(number("CHECKUP_PAGE_CHARS", 6000))  # how much of one page the model gets to read
