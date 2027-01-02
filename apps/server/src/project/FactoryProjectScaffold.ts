import type { FactoryProjectBrief, ProjectScript } from "@t3tools/contracts/project";

/** Fixed paths only. User guidance is content, never a path or a shell command. */
export function factoryProjectFiles(name: string, brief: FactoryProjectBrief) {
  const section = (title: string, content: string) =>
    "# " + title + "\n\n" + (content.trim() || "To be defined.") + "\n";
  const scripts = factoryScripts(brief);
  return [
    ...(scripts.length ? [{ path: "t3.json", contents: JSON.stringify({ scripts }, null, 2) + "\n" }] : []),
    {
      path: "AGENTS.md",
      contents: [
        "# Project instructions",
        "",
        "Read the following files before planning or implementing changes:",
        "- [Product](PRODUCT.md)",
        "- [Architecture](ARCHITECTURE.md)",
        "- [Design principles](DESIGN.md)",
        "- [Business rules](BUSINESS_RULES.md)",
        "- [Agent roles](AGENT_ROLES.md)",
        "- [Validation](VALIDATION.md)",
        "",
        "Follow the project guidance and existing repository conventions. If guidance conflicts, explain the conflict before proceeding. Add tests for behavioral changes and report the checks run. Ask for approval before production deployment.",
        "",
      ].join("\n"),
    },
    { path: "PRODUCT.md", contents: section("Product", name + "\n\n## Description\n" + (brief.description.trim() || "To be defined.") + "\n\n## Audience\n" + (brief.audience.trim() || "To be defined.") + "\n\n## Goals\n" + (brief.goals.trim() || "To be defined.")) },
    { path: "ARCHITECTURE.md", contents: section("Architecture", brief.architecture) },
    { path: "DESIGN.md", contents: section("Design principles", brief.design) },
    { path: "BUSINESS_RULES.md", contents: section("Business rules", brief.rules) },
    { path: "AGENT_ROLES.md", contents: section("Agent roles and instructions", brief.agents) },
    { path: "VALIDATION.md", contents: section("Validation", [brief.checks, "## Run project", brief.run || "To be defined.", "## Run tests", brief.test || "To be defined."].join("\n\n")) },
    { path: "factory.json", contents: JSON.stringify({ version: 1, name, ...brief }, null, 2) + "\n" },
  ];
}

export function factoryScripts(brief: FactoryProjectBrief) {
  const scripts: Omit<ProjectScript, "id">[] = [];
  if (brief.run?.trim()) scripts.push({ name: "Run project", icon: "play", command: brief.run.trim(), runOnWorktreeCreate: false });
  if (brief.test?.trim()) scripts.push({ name: "Run tests", icon: "test", command: brief.test.trim(), runOnWorktreeCreate: false });
  return scripts;
}
