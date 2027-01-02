# Factory floor

Open **Factory floor** in the T3 sidebar or go to `/factory`. The desktop and web home routes open the floor with the usual collapsible T3 sidebar. The sidebar lists projects and active or pending threads for the selected company. The floor toolbar also counts workflow decisions and follows the search and project filters. **Threads** returns to standard T3. A direct thread link still opens that thread.

## Company and project boundaries

Use the company name to rename the first workspace, edit its Markdown wiki, or add a company. Keep company goals, decisions, incident lessons and shared guardrails here. Register owners, skills, MCP servers and access policies. Store identifiers only. Never store credentials, customer data or production logs in these fields.

One company can contain multiple independent projects. For example, put Graxa and a second application in the same company. Each project has a separate product brief, architecture, design principles, guardrails, agent instructions, test standards and commands. The profile key includes both environment ID and project ID. New projects belong to the selected company. Existing unassigned projects appear in the first workspace. Projects can be moved from their inspector.

Company membership, wiki, local guidance and manual assignments are client-local organizational features. They do not restrict access to the underlying T3 server. Use separate authenticated environments and provider accounts for separate trust boundaries. Registry entries document policy. They cannot provision secret storage or enforce permissions. Review exported company.json in a private repository, then import and save it on each client that needs it. Wiki inclusion in prompts is opt-in. A copied workflow definition contains a snapshot of the selected context and registry.

## Working on the floor

- **Project settings** or **Stock and tools** opens the project list, project filter and creation wizard. Select a project to edit it, use its repo logo or upload one. A logo upload writes a new file to the repository. Project title and icon are saved by T3.
- **New project** initializes a managed local Git repo on the selected server. Its first commit includes AGENTS.md, PRODUCT.md, ARCHITECTURE.md, DESIGN.md, BUSINESS_RULES.md, AGENT_ROLES.md, VALIDATION.md and factory.json. If commands are supplied, review and import them from t3.json in T3 Project actions. No remote is published. Configure a Git identity for the initial commit.
- Set a non-interactive test command with frozen dependencies, a fixed seed, isolated fixtures and controlled time. Enter the actual startup command for each project. Do not paste secrets. Commands saved through the editor use T3 project actions and require settings permission. These actions do not run on worktree creation. Review changes to factory.json and the corresponding Markdown files in Git to share them. Importing guidance does not execute or install commands.
- **New chat** or **New task** opens intake. Select a source, request and acceptance criteria. Selecting Issue loads up to 20 open issues for that project through the configured T3 tracker, which can consume API quota. Check the title and URL before sharing. Planner can draft missing criteria. A specialist draft opens in the T3 composer for review. It cannot enforce the workflow gates.
- The floor shows loaded active, pending or explicitly assigned work and live factory runs. Idle conversations stay searchable via **/** or project history. Assign a regular thread to a station or clear it. Workflow stations follow reported steps. Issues counts local assignments, independently of the external issue board. Clean is a manual station and never deletes a checkout.
- **Needs you** opens pending approvals, questions, proposed plans and paused runs under the current filters. Review each in its source thread or workflow. Queue shows waiting workflows and queued threads. The histogram counts latest updates per visible item in half-hour buckets, not completed tasks. Waiting time approximates time since last update. Fuel and Machines show reported data from one project environment. A dash means unavailable. Devices counts connected environments.

## Versioned orchestration

1. Choose a default model for the project. Enable **Settings → Labs → Workflows** on its T3 server. Review [T3 Workflows](user/workflows.md) before installing executable code.
2. In Work intake, expand **Set up and run with T3 Workflows**. Review the generated source, including its absolute project root, role prompts, models, risk pattern and hooks. Commit it in a private infrastructure repository. Increment version on changes and retain old definitions while their runs are active. Install the reviewed definition under Workflows → Definitions on the owning server.
3. Install trusted, executable hooks outside agent checkouts in `~/.t3/factory-hooks/<workflow-name>/`. Each receives four arguments consisting of checkout path, base SHA, candidate SHA and artifact reference (empty until built). The hook must verify the exact candidate in an isolated runner. Return exit code zero and one short, non-secret evidence reference on success. Missing hooks or failed checks block delivery. Steps may replay after interruption, so use idempotent operations.
4. Required verification hooks are `unit`, `integration`, `security`, `secrets`, `dependencies`, `contracts`, `browser` and `build`. Configure the contract hook to validate dependent repositories and the browser hook to retain screenshot/video evidence. Return an immutable artifact ID from build. The project profile is guidance, never executable CI configuration.
5. Copy the generated POSIX start command to the server after review. It runs paid agents and can persist request text in shell history. The planner, implementer, reviewer and auditor use separate worktrees. The workflow validates commit ancestry and whitespace and checks review verdicts before invoking checks. High-risk changes require individual decisions. This heuristic can miss risks. Enforce protected branches, role separation and deployment authorization externally.
6. Release is off by default. When requested, configure `stage`, `smoke`, `deploy`, `telemetry` and `rollback` hooks. Smoke and telemetry must return exactly `healthy` on success. Require independent server-side approval controls. Pin staging, production and rollback to the same artifact, and store the previous version externally. Telemetry failure prompts a rollback decision. Record incident lessons in the wiki. There is no continuous monitoring after the run.

Worktrees isolate file changes only. Use separate sandboxed workers with least-privilege identities, no access to host configuration or deployment credentials, and a separate protected delivery system. Use T3 run history to inspect decisions and evidence. This setup does not provide a tamper-proof audit log.

## Local verification

With a clean checkout and [Vite+](https://viteplus.dev/guide/) installed, run the following on Apple Silicon.

```sh
git switch factory/factory-floor
git pull --ff-only origin factory/factory-floor
vp i
vp test run apps/server/src/project/FactoryProjectScaffold.test.ts apps/web/src/components/factoryPolicy.test.ts
node apps/server/scripts/test-factory-workflow.mjs
vp run dev:desktop
```

For a local installer run `vp run dist:desktop:dmg:arm64` and open the new artifact under `release/`. The installed app is not updated by pulling source changes.

Create two projects with different test commands. Verify company switching, project filters, attention, command import and that each draft includes only the intended project's guidance. Use a disposable environment to test the workflow with a failed check and a denied approval before connecting delivery services.
