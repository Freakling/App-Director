## Release v1.16.3

### Changes
- Bump VERSION to 1.16.3

## OpenClaw Compatibility (v1.16.2)

This release includes the OpenClaw compatibility work from v1.16.2:

### New Features
- `--tools openclaw` flag in `install.sh` to install OpenClaw workflow skills
- 12 native OpenClaw skills created under `framework/skills/`:
  - acceptance, align, design, drift-reset, next-task, prototype, prune, refresh-model-sizing, release, review, spike, selftest

### Usage
**Option A (Repo as workspace):**
```bash
bash install.sh --tools openclaw /path/to/your-app
```

**Option B (Separate workspace - recommended for clean Git trees):**
```bash
bash install.sh --tools openclaw --workspace ~/.openclaw/workspaces/<agent> /path/to/your-app
```

Option B automatically:
- Creates `<ws>/skills` symlink/junction to `<project-root>/skills`
- Appends AGENTS.md pointer block to tell OpenClaw to read `<project-root>/AGENTS.md`

### Upgrading
OpenClaw workspace skills do not auto-update. To upgrade `.app-director/` and `skills/*/SKILL.md`:
1. Pull the latest App-Director release
2. Re-run `bash /path/to/App-Director/install.sh --tools openclaw /path/to/your-app`
