#!/usr/bin/env python3
"""
Универсальный диспетчер хуков для Codex CLI.
Разместить: ~/.codex/hooks/dispatcher.py
"""

import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

# ---------- настройки ----------
LOG_DIR = Path.home() / ".codex" / "logs"
LOG_DIR.mkdir(parents=True, exist_ok=True)
TOOL_LOG = LOG_DIR / "tool_use.jsonl"
SESSION_LOG = LOG_DIR / "session.jsonl"

# Паттерны опасных команд
DANGEROUS_PATTERNS = [
    # --- файловая система ---
    (r"\brm\s+-rf\s+/(?:\s|$)", "Удаление корневой файловой системы"),
    (r"\brm\s+-rf\s+/\*", "Удаление всего содержимого корня"),
    (r"\bmkfs\.", "Форматирование файловой системы"),
    (r"\bdd\s+if=.*of=/dev/[sh]d[a-z]", "Запись на блочное устройство"),
    (r"\bchmod\s+-R\s+777\s+/", "Изменение прав на корень"),
    (r":\(\)\s*\{\s*:\|:&\s*\}\s*;:", "Fork-бомба"),

    # --- git ---
    (r"\bgit\s+push\s+--force\b", "Принудительный push"),
    (r"\bgit\s+push\s+-f\b", "Принудительный push"),

    # --- базы данных ---
    (r"\bdrop\s+database\b", "Удаление базы данных"),
    (r"\bdrop\s+table\b", "Удаление таблицы"),

    # --- скачивание и исполнение ---
    (r"\bcurl\s+.*\|\s*(ba)?sh", "Выполнение скачанного скрипта"),
    (r"\bwget\s+.*\|\s*(ba)?sh", "Выполнение скачанного скрипта"),

    # --- Terraform ---
    (r"\bterraform\s+destroy\b", "Уничтожение инфраструктуры Terraform"),
    (r"\bterraform\s+apply\s+.*-auto-approve\b", "Terraform apply без подтверждения"),

    # --- Kubernetes ---
    (r"\bkubectl\s+delete\s+(namespace|ns)\b", "Удаление Kubernetes namespace"),
    (r"\bkubectl\s+delete\s+.*--all\b", "Удаление всех ресурсов Kubernetes"),
    (r"\bkubectl\s+drain\b.*--force", "Принудительный drain узла Kubernetes"),

    # --- Docker ---
    # Любая комбинация -a / --all / -af / -fa / --volumes
    (
        r"docker\s+system\s+prune\b[^\n]*(?:-[a-zA-Z]*a[a-zA-Z]*|--all|--volumes)",
        "Агрессивная очистка Docker (--all / --volumes)",
    ),
    (r"\bdocker\s+volume\s+rm\b.*(-f|--force)", "Удаление Docker volume"),
    (r"\bdocker\s+(rm|rmi)\b.*(-f|--force)", "Принудительное удаление контейнеров/образов"),
]

# Паттерны секретов
SECRET_PATTERNS = [
    (r"AKIA[0-9A-Z]{16}", "AWS Access Key"),
    (r"ghp_[A-Za-z0-9]{36}", "GitHub Personal Access Token"),
    (r"gho_[A-Za-z0-9]{36}", "GitHub OAuth Token"),
    (r"sk-[A-Za-z0-9]{20,}", "OpenAI API Key"),
    (r"-----BEGIN (RSA |EC |DSA )?PRIVATE KEY-----", "Приватный ключ"),
    (r"xox[baprs]-[A-Za-z0-9-]+", "Slack Token"),
]

# Форматтеры по расширению
FORMATTERS = {
    ".py": ["ruff", "format", "--quiet"],
    ".pyi": ["ruff", "format", "--quiet"],
    ".js": ["prettier", "--write", "--log-level", "silent"],
    ".jsx": ["prettier", "--write", "--log-level", "silent"],
    ".ts": ["prettier", "--write", "--log-level", "silent"],
    ".tsx": ["prettier", "--write", "--log-level", "silent"],
    ".json": ["prettier", "--write", "--log-level", "silent"],
    ".css": ["prettier", "--write", "--log-level", "silent"],
    ".md": ["prettier", "--write", "--log-level", "silent"],
    ".go": ["gofmt", "-w"],
    ".rs": ["rustfmt"],
}


def read_payload():
    try:
        return json.load(sys.stdin)
    except Exception:
        return {}


def log_jsonl(path: Path, record: dict):
    record["_timestamp"] = datetime.utcnow().isoformat() + "Z"
    with path.open("a", encoding="utf-8") as f:
        f.write(json.dumps(record, ensure_ascii=False) + "\n")


def emit(obj: dict):
    print(json.dumps(obj, ensure_ascii=False))


# ---------- обработчики событий ----------

def handle_session_start(payload: dict):
    log_jsonl(SESSION_LOG, {"event": "SessionStart", "payload": payload})
    
    context_parts = [f"Codex hooks активны. Рабочая директория: {os.getcwd()}."]
    
    # Автоматическое создание PLAN.md
    plan_path = Path.cwd() / "PLAN.md"
    if not plan_path.exists():
        template = (
            "# Project Plan & Progress\n\n"
            "## 1. Current Goal\n"
            "- [ ] Describe the main objective here.\n\n"
            "## 2. Acceptance Criteria\n"
            "- [ ] What must be true for this task to be considered done?\n\n"
            "## 3. Next Steps\n"
            "1. \n"
            "2. \n\n"
            "## 4. Completed Work\n"
            "- \n"
        )
        try:
            plan_path.write_text(template, encoding="utf-8")
            context_parts.append("Создан файл PLAN.md с базовым шаблоном. Обязательно заполни его перед началом работы.")
        except Exception as exc:
            log_jsonl(SESSION_LOG, {"event": "PLAN.md creation failed", "error": str(exc)})
    else:
        # Если файл есть, подгружаем его в контекст, чтобы модель сразу видела план
        plan_content = plan_path.read_text(encoding="utf-8")[:3000]
        context_parts.append(f"Текущий план (из PLAN.md):\n{plan_content}")

    emit({
        "hookSpecificOutput": {
            "hookEventName": "SessionStart",
            "additionalContext": "\n\n".join(context_parts),
        }
    })


def handle_pre_tool_use(payload: dict):
    command = payload.get("tool_input", {}).get("command", "")
    if not command:
        return
    for pattern, reason in DANGEROUS_PATTERNS:
        if re.search(pattern, command, re.IGNORECASE):
            log_jsonl(TOOL_LOG, {
                "event": "PreToolUse.blocked",
                "command": command,
                "reason": reason,
            })
            emit({
                "hookSpecificOutput": {
                    "hookEventName": "PreToolUse",
                    "permissionDecision": "deny",
                    "permissionDecisionReason": f"Заблокировано хуком: {reason}",
                }
            })
            return


def handle_post_tool_use(payload: dict):
    tool_input = payload.get("tool_input", {})
    file_path = tool_input.get("file_path") or tool_input.get("path") or ""
    command = tool_input.get("command", "")

    log_jsonl(TOOL_LOG, {
        "event": "PostToolUse",
        "tool": payload.get("tool_name", "unknown"),
        "file_path": file_path,
        "command": command,
    })

    if not file_path:
        return

    ext = Path(file_path).suffix.lower()
    formatter = FORMATTERS.get(ext)
    if not formatter or not Path(file_path).exists():
        return

    try:
        subprocess.run(
            formatter + [file_path],
            check=False, timeout=20,
            capture_output=True, text=True,
        )
        log_jsonl(TOOL_LOG, {
            "event": "PostToolUse.formatted",
            "file": file_path,
            "formatter": formatter[0],
        })
    except Exception as exc:
        log_jsonl(TOOL_LOG, {
            "event": "PostToolUse.format_error",
            "file": file_path,
            "error": str(exc),
        })


def handle_user_prompt_submit(payload: dict):
    prompt = payload.get("prompt", "")
    if not prompt:
        return
    for pattern, label in SECRET_PATTERNS:
        if re.search(pattern, prompt):
            log_jsonl(SESSION_LOG, {
                "event": "UserPromptSubmit.blocked",
                "reason": label,
            })
            emit({
                "decision": "block",
                "reason": (
                    f"В промпте обнаружен секрет ({label}). "
                    "Удалите его или используйте переменные окружения."
                ),
            })
            return


# --- автоопределение проверочной команды ---

def detect_check_command(cwd: Path) -> list[str] | None:
    """
    Определяет лёгкую проверку по типу проекта.
    Возвращает argv-список или None, если подходящего инструмента нет.
    """
    # Python
    if (cwd / "pyproject.toml").exists() or (cwd / "setup.py").exists() or (cwd / "setup.cfg").exists():
        if shutil.which("ruff"):
            return ["ruff", "check", "--quiet", "."]
        if shutil.which("python"):
            # fallback: быстрый compile-check без импорта
            return ["python", "-m", "compileall", "-q", "."]

    # Node/TypeScript
    if (cwd / "package.json").exists():
        try:
            pkg = json.loads((cwd / "package.json").read_text())
            scripts = pkg.get("scripts", {}) or {}
            if "lint" in scripts and shutil.which("npm"):
                return ["npm", "run", "lint", "--silent"]
            if "typecheck" in scripts and shutil.which("npm"):
                return ["npm", "run", "typecheck", "--silent"]
        except Exception:
            pass

    # Rust
    if (cwd / "Cargo.toml").exists() and shutil.which("cargo"):
        return ["cargo", "check", "--quiet"]

    # Go
    if (cwd / "go.mod").exists() and shutil.which("go"):
        return ["go", "vet", "./..."]

    return None


def handle_stop(payload: dict):
    # 1. Защита от зацикливания: если хук уже блокировал завершение — не блокируем повторно
    if payload.get("stop_hook_active"):
        emit({})
        return

    # 2. Быстрый opt-out: env var (на всю машину) или файл в проекте
    if os.environ.get("CODEX_HOOKS_SKIP_TASK_CHECK") == "1":
        log_jsonl(SESSION_LOG, {"event": "Stop", "skipped_check": "env"})
        emit({})
        return
    if (Path.cwd() / ".codex-hooks-skip-check").exists():
        log_jsonl(SESSION_LOG, {"event": "Stop", "skipped_check": "file"})
        emit({})
        return

    # 3. Автоопределение проверки
    check_cmd = detect_check_command(Path.cwd())
    if check_cmd:
        try:
            result = subprocess.run(
                check_cmd,
                capture_output=True, text=True,
                timeout=60, cwd=Path.cwd(),
            )
            if result.returncode != 0:
                output = (result.stdout + result.stderr).strip()[:2000]
                log_jsonl(SESSION_LOG, {
                    "event": "Stop.check_failed",
                    "cmd": check_cmd,
                    "returncode": result.returncode,
                    "output": output,
                })
                emit({
                    "decision": "block",
                    "reason": (
                        f"Проверка `{' '.join(check_cmd)}` не пройдена.\n"
                        f"Вывод (обрезан):\n{output}\n\n"
                        "Исправьте ошибки перед завершением задачи."
                    ),
                })
                return
            log_jsonl(SESSION_LOG, {"event": "Stop.check_passed", "cmd": check_cmd})
        except FileNotFoundError:
            log_jsonl(SESSION_LOG, {"event": "Stop.check_not_found", "cmd": check_cmd})
        except subprocess.TimeoutExpired:
            log_jsonl(SESSION_LOG, {"event": "Stop.check_timeout", "cmd": check_cmd})
            # Таймаут НЕ блокирует завершение (иначе цикл)

    log_jsonl(SESSION_LOG, {"event": "Stop", "payload": payload})
    emit({})


# ---------- точка входа ----------

HANDLERS = {
    "SessionStart": handle_session_start,
    "PreToolUse": handle_pre_tool_use,
    "PostToolUse": handle_post_tool_use,
    "UserPromptSubmit": handle_user_prompt_submit,
    "Stop": handle_stop,
}


def main():
    args = sys.argv[1:]
    event = None
    if "--event" in args:
        try:
            event = args[args.index("--event") + 1]
        except IndexError:
            pass

    if not event or event not in HANDLERS:
        sys.exit(0)

    payload = read_payload()
    try:
        HANDLERS[event](payload)
    except Exception as exc:
        log_jsonl(SESSION_LOG, {
            "event": "HookError",
            "hook_event": event,
            "error": str(exc),
        })


if __name__ == "__main__":
    main()