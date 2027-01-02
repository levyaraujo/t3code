import { assert, it } from "@effect/vitest";

import { factoryProjectFiles, factoryScripts } from "./FactoryProjectScaffold.ts";

it("creates independent project guidance at fixed paths", () => {
  const brief = {
    description: "A workshop app", audience: "Owners", goals: "Track jobs",
    architecture: "Modular monolith", design: "Accessible forms", rules: "Approval required",
    agents: "Reviewer checks tests", checks: "pnpm test",
  };
  const files = factoryProjectFiles("Workshop", brief);
  const byPath = new Map(files.map((file) => [file.path, file.contents]));
  assert.deepEqual([...byPath.keys()], [
    "AGENTS.md", "PRODUCT.md", "ARCHITECTURE.md", "DESIGN.md",
    "BUSINESS_RULES.md", "AGENT_ROLES.md", "VALIDATION.md", "factory.json",
  ]);
  assert.include(byPath.get("AGENTS.md")!, "ARCHITECTURE.md");
  assert.include(byPath.get("PRODUCT.md")!, "Track jobs");
  assert.include(byPath.get("ARCHITECTURE.md")!, "Modular monolith");
  assert.include(byPath.get("AGENT_ROLES.md")!, "Reviewer checks tests");
  assert.deepEqual(JSON.parse(byPath.get("factory.json")!), { version: 1, name: "Workshop", ...brief });
});

it("keeps user input out of file paths", () => {
  const brief = {
    description: "../../outside", audience: "", goals: "", architecture: "",
    design: "", rules: "", agents: "", checks: "",
  };
  const files = factoryProjectFiles("../example", brief);
  assert.isTrue(files.every((file) => !file.path.includes("/")));
  assert.include(files.find((file) => file.path === "PRODUCT.md")!.contents, "../../outside");
});

it("registers only explicit commands and never auto-runs them", () => {
  const brief = {description:"",audience:"",goals:"",architecture:"",design:"",rules:"",agents:"",checks:"Requires a clean database"};
  assert.deepEqual(factoryScripts(brief), []);
  const configured = { ...brief, run: "make dev", test: "make test-ci" };
  const scripts = factoryScripts(configured);
  assert.deepEqual(scripts.map(s => s.command), ["make dev", "make test-ci"]);
  assert.isTrue(scripts.every(s => !s.runOnWorktreeCreate && !s.runOnSettle));
  const files = factoryProjectFiles("Test", configured);
  assert.deepEqual(JSON.parse(files.find(f => f.path === "t3.json")!.contents), {scripts});
  assert.include(files.find(f => f.path === "VALIDATION.md")!.contents, "make test-ci");
});
