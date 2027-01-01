# Factory floor

Open **Factory floor** from the sidebar or navigate to `/factory`.

The map uses the projects and visible threads already loaded by T3 Code. Select a station to inspect its threads or select a project to edit its goals, architecture, design principles, business rules and validation commands. The project panel can open a worktree draft with this guidance in the composer.

## Local development

Follow [the development runbook](operations/00_development.md). Install Vite+ and the pinned Node version, then run from the repository root.

```sh
git clone https://github.com/levyaraujo/t3code.git
cd t3code
git switch factory/factory-floor
vp i
vp run dev
```

Open the pairing URL printed by the dev runner. Select Factory floor in the sidebar. Use an isolated development home as described in the runbook if needed. The development runner can seed a worktree's local state. Use `--no-seed` to avoid that.

## Manual checks

1. Add or select two T3 projects and open each headquarters.
2. Save different guidance for each project and reload the page.
3. Open a task draft from one project and check the composer contains only that project's guidance. Review the draft before sending.
4. Select a thread and change its station. Verify it moves to that station and opens in the normal thread view.
5. Check the attention count against threads with pending approvals or user input.

## Validation

```sh
vp run check:changed
```

## Current scope

Guidance and manual station assignments are stored in the current browser's local storage. They do not sync across devices. Active threads default to Development and other threads default to Backlog until manually assigned. The map does not yet derive CI, review or deployment status from external services. Existing threads are not automatically rewritten with project guidance. Repository instructions remain the source of truth for other agent sessions.
