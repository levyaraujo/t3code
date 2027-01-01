# Factory floor

Open **Factory floor** from the sidebar or navigate to `/factory`.

## Create a project

Select **New project**, choose a connected environment, and complete the product, architecture, design, and agent guidance steps. Review and create the project. T3 creates a managed folder and initializes Git on that environment. It attempts an initial commit and registers the project in T3. Git identity must be configured for the commit to succeed. No remote repository is published.

The generated repository contains `AGENTS.md`, `PRODUCT.md`, `ARCHITECTURE.md`, `DESIGN.md`, `BUSINESS_RULES.md`, `AGENT_ROLES.md`, `VALIDATION.md`, and `factory.json`. Agents can read these files from the repository. Edit the files in the repository to share changes across devices. The factory inspector's local guidance is a separate browser setting and can be edited there as well.

## Edit a project

Select a headquarters and choose **Edit project** to change its name, logo, goals, architecture, design principles, rules and validation commands. Choose an image already in the repository, upload a PNG, JPEG, WebP, SVG or ICO up to 2 MB, or restore automatic repository icon discovery. Uploads are written to the project folder when saved and require filesystem write permission. Project name and icon changes are registered in T3. Factory guidance edits remain local to the browser.

The map fills the available workspace width. The inspector opens over the map and can be closed with its close button.

## macOS and desktop

The Electron app opens Factory floor when launched at its home URL. Use the Threads button in the factory sidebar to return to the standard thread home. Direct links to threads and the web home remain available.

Run `vp run dev:desktop` for development or `vp run dist:desktop:dmg:arm64` for an unsigned Apple Silicon installer. The installer is written to `release/`. Rebuild and install the new artifact to update a previously installed app.

## Factory sidebar

On the Factory floor, the sidebar shows project counts, active work, pending approvals and user input. Select a project to open its headquarters or select a thread to open it in T3. The standard thread sidebar returns when you leave the factory. Counts reflect the threads currently loaded by T3. The sidebar previews five pending or active threads per section. Project inspectors prioritize pending requests and active work. Other threads are available in a collapsed history with search and pagination.

## Factory map

The map uses the projects and visible threads already loaded by T3 Code. Select a station to inspect its threads or select a project to edit its local goals, architecture, design principles, business rules and validation commands. The project panel can open a worktree draft with this guidance in the composer.

## Local development

Follow the [development runbook](operations/00_development.md). Install [Vite+](https://viteplus.dev/guide/) and open a new terminal so `vp` is on PATH. The project declares its Node version in `package.json`.

```sh
git clone https://github.com/levyaraujo/t3code.git
cd t3code
git switch factory/factory-floor
vp i
vp run dev
```

If you already cloned the repository, start with `cd` to its directory. Open the pairing URL printed by the dev runner. Select Factory floor in the sidebar. See the runbook for isolated development homes and `--no-seed`.

## Manual checks

1. Select **New project**, enter distinct product, architecture, design and agent guidance, then create it.
2. Verify the project appears on the map and its folder contains the generated files. Check the Git commit or any Git identity warning.
3. Create a second project with different guidance. Open each headquarters and check that its task draft contains its own guidance.
4. Select a thread and change its station. Verify it moves to that station and opens in the normal thread view.
5. Check the attention count against threads with pending approvals or user input.

## Validation

```sh
vp run check:changed
vp test run apps/server/src/project/FactoryProjectScaffold.test.ts
```

## Current scope

Inspector guidance and manual station assignments are stored in the current browser's local storage. They do not sync across devices. Generated project files live on the selected environment. Active threads default to Development and other threads default to Backlog until manually assigned. The map does not yet derive CI, review or deployment status from external services. Existing threads are not automatically rewritten with project guidance.
