# {{APP_NAME}}

{{ONE_PARAGRAPH_DESCRIPTION}}

Instructions for AI assistants working on this app. The workflow is App Director: its rules are in `.app-director/rules.md`, which names the procedure for each kind of request. Read it before any work, unless your tool has already loaded it (Claude Code imports it: @.app-director/rules.md).

## Project facts
- Stack: {{STACK}} · {{PLATFORMS}}
- Storage: {{STORAGE}}
- API: {{API_OR_NONE}}

## Layout
<!-- The real folders of this project. Onboarding fills this in; keep it current when folders move. -->
| Folder | Holds |
|---|---|
| `src/screens/` or `src/pages/` | UI layer: screens and pages (display only, no data-layer imports) |
| `src/components/` | UI layer: shared display components |
| `src/services/` or `src/hooks/` | Logic layer: business logic, state management |
| `src/stores/` or `src/providers/` | Logic layer: state containers |
| `src/api/` or `src/data/` | Data layer: storage and network access |
| `src/repositories/` | Data layer: data-access abstractions |
| `tests/` | Tests |
| `product/ui/` | Screen specs (one per screen) and `captures/` (gitignored); the director's drawings are in `director/ui/` |
| `tools/ui/` | Screen capture (Node and Playwright, kept apart from the app); `screens.mjs` is the screen catalog |

## Architecture
One row per significant system: what it owns and where its boundary is.

| System | Owns | Where | Talks to |
|---|---|---|---|

## Ownership
<!-- Filled in during onboarding. One row per work area where ownership matters.
Owner: agent | human | shared. For human-owned areas, the agent uses the placeholder described. -->
| Area | Owner | Placeholder |
|---|---|---|
<!-- | Visual design / assets      | human | `<img src="placeholder.svg" alt="[PLACEHOLDER]" />`  | -->
<!-- | Infrastructure / deployment | human | config stub with # PLACEHOLDER on values to set       | -->
<!-- | director/                   | human | read-only for the agent                               | -->
<!-- | UI / screen layout          | director designs (director/ui/), agent builds | minimal functional component, commented for redesign | -->

## Project rules
<!-- Only where this project differs from App Director defaults, as agreed with the human.
Examples:
- Model sizing: on
  - XS: claude-haiku-4-5-20251001
  - S:  claude-haiku-4-5-20251001
  - M:  claude-sonnet-5-5
  - L:  claude-opus-5-5
  - XL: claude-opus-5-5
- No git remote: never push.
## OpenClaw
<!-- OpenClaw reads AGENTS.md and skills/<name>/SKILL.md at workspace root, spawns subagents via sessions_spawn(task=..., cleanup="delete"). Native skills live under framework/skills/ and are installed into skills/ at project root. -->
- **Read first:** `AGENTS.md` for context, `skills/<name>/SKILL.md` for each native skill.
- **Spawn subagents:** `sessions_spawn(task=..., cleanup="delete")` for fresh-context reviewers/workers.
- **Skills location:** `framework/skills/` (installed to `skills/` at project root via `install.sh --tools openclaw`).
