#!/bin/bash
# App-Director session touch hook
# Records which files were touched by a session

session_id="${1:-${SESSION_ID:-unknown}}"
if [ "$session_id" = "unknown" ]; then
    exit 0
fi

PROJECT_DIR="$(dirname "$0")/.."

# Record touched files for code files
if [ "$1" = "before" ]; then
    # Snapshot before command
    git status --porcelain --untracked-files=all > "$PROJECT_DIR/.claude/sessions/${session_id}.pre" 2>/dev/null || true
elif [ "$1" = "after" ]; then
    # Record changes
    git status --porcelain --untracked-files=all > "$PROJECT_DIR/.claude/sessions/${session_id}.post" 2>/dev/null || true

    # Compute touched files
    if [ -f "$PROJECT_DIR/.claude/sessions/${session_id}.pre" ] && [ -f "$PROJECT_DIR/.claude/sessions/${session_id}.post" ]; then
        diff <(sort "$PROJECT_DIR/.claude/sessions/${session_id}.pre") <(sort "$PROJECT_DIR/.claude/sessions/${session_id}.post") | \
            awk '{print $3}' | sort -u > "$PROJECT_DIR/.claude/sessions/${session_id}.touched"
    fi
fi

exit 0
