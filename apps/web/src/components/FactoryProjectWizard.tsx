import { AuthOrchestrationOperateScope } from "@t3tools/contracts/auth";
import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { FactoryProjectBrief } from "@t3tools/contracts/project";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { useEffect, useRef, useState } from "react";

import { useEnvironments } from "../state/environments";
import { projectEnvironment } from "../state/projects";
import { useEnvironmentScope } from "../state/session";
import { useAtomCommand } from "../state/use-atom-command";

const EMPTY_BRIEF: FactoryProjectBrief = {
  description: "", audience: "", goals: "", architecture: "",
  design: "", rules: "", agents: "Planner defines acceptance criteria. Implementer adds regression tests. Reviewer checks architecture. Auditor checks security and rollback.", checks: "", run: "", test: "",
};

const STEPS = [
  { title: "Product", fields: [
    ["description", "Description"], ["audience", "Target audience"], ["goals", "Goals"],
  ] },
  { title: "Architecture and design", fields: [
    ["architecture", "Architecture, stack and modules"], ["design", "Design principles"],
    ["rules", "Guardrails and business rules"],
  ] },
  { title: "Agents and validation", fields: [
    ["agents", "Agent roles and instructions"], ["checks", "Test standards, fixtures and validation"],
    ["run","Run project command"], ["test","Deterministic test command"],
  ] },
] as const;

export function FactoryProjectWizard(props: {
  onClose: () => void;
  onCreated: (environmentId: EnvironmentId, projectId: string, brief: FactoryProjectBrief) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const { environments } = useEnvironments();
  const connected = environments.filter((entry) => entry.connection.phase === "connected");
  const [chosen, setChosen] = useState<EnvironmentId | null>(null);
  const environmentId = chosen ?? connected[0]?.environmentId ?? null;
  const canCreate = useEnvironmentScope(environmentId, AuthOrchestrationOperateScope);
  const createNew = useAtomCommand(projectEnvironment.createNew, { reportFailure: false });
  const [name, setName] = useState("");
  const [brief, setBrief] = useState<FactoryProjectBrief>({ ...EMPTY_BRIEF });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const validProduct = name.trim().length > 0 && brief.goals.trim().length > 0;
  const validArchitecture = brief.architecture.trim().length > 0 && brief.design.trim().length > 0;
  const valid = validProduct && validArchitecture && brief.agents.trim().length > 0;

  async function submit() {
    if (!valid || !environmentId || !canCreate || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await createNew({ environmentId, input: { name: name.trim(), brief } });
      if (result._tag === "Failure") {
        const cause = squashAtomCommandFailure(result);
        setError(cause instanceof Error ? cause.message : "Could not create the project.");
        return;
      }
      props.onCreated(environmentId, result.value.projectId, brief);
      if (result.value.commitError) {
        // The project exists even when Git could not make the initial commit.
        window.alert("Project created without an initial Git commit: " + result.value.commitError);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the project.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const current = STEPS[step];
  return (
    <dialog ref={dialog} className="ff-wizard" aria-labelledby="ff-wizard-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) props.onClose(); }}>
      <h2 id="ff-wizard-title">New factory project</h2>
      <p className="ff-muted">Step {step + 1} of 4 · {current?.title ?? "Initialize"}</p>
      {step === 0 && <>
        <label className="ff-field">Environment
          <select value={environmentId ?? ""} disabled={busy} onChange={(event) => {
            setChosen(connected.find((entry) => entry.environmentId === event.target.value)?.environmentId ?? null);
          }}>
            {connected.length === 0 && <option value="">No connected environment</option>}
            {connected.map((entry) => <option key={entry.environmentId} value={entry.environmentId}>{entry.label}</option>)}
          </select>
        </label>
        <label className="ff-field">Project name
          <input value={name} maxLength={200} onChange={(event) => setName(event.target.value)} />
        </label>
      </>}
      {current?.fields.map(([key, label]) => (
        <label className="ff-field" key={key}>{label}
          <textarea value={brief[key] ?? ""} maxLength={16000} rows={3}
            onChange={(event) => setBrief((previous) => ({ ...previous, [key]: event.target.value }))} />
        </label>
      ))}
      {step === 2 && <p className="ff-muted">Import commands from t3.json in Project actions. Use pinned tools, isolated fixtures and a non-interactive test command. Never paste credentials.</p>}
      {step === 3 && <>
        <p>Create <strong>{name}</strong> in the selected environment's managed projects folder.</p>
        <p className="ff-muted">The repository will include AGENTS.md, product, architecture, design, business rules, agent roles, validation, factory.json and t3.json when commands are supplied.</p>
        <p className="ff-muted">An initial Git commit will be attempted. No remote repository is published.</p>
      </>}
      {step === 0 && environmentId !== null && !canCreate &&
        <p className="ff-alert">Project creation permission is required in this environment.</p>}
      {error && <p role="alert" className="ff-alert">{error}</p>}
      <div className="ff-actions">
        <button disabled={busy} onClick={props.onClose}>Cancel</button>
        {step > 0 && <button disabled={busy} onClick={() => setStep(step - 1)}>Back</button>}
        {step < 3 ? <button className="ff-primary"
          disabled={busy || (step === 0 && (!validProduct || !environmentId || !canCreate)) || (step === 1 && !validArchitecture) || (step === 2 && !brief.agents.trim())}
          onClick={() => setStep(step + 1)}>Next</button>
          : <button className="ff-primary" disabled={busy || !valid || !canCreate || !environmentId}
              onClick={() => void submit()}>{busy ? "Creating…" : "Create project"}</button>}
      </div>
    </dialog>
  );
}
