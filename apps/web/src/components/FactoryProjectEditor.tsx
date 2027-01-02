import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";
import { AuthFilesystemWriteScope, AuthOrchestrationOperateScope } from "@t3tools/contracts/auth";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

import { useEnvironments } from "../state/environments";
import { useProjectScriptSettings } from "./settings/useProjectScriptSettings";
import { randomUUID } from "../lib/utils";

import { refreshProjectFaviconUrl } from "../state/assets";
import { projectEnvironment } from "../state/projects";
import { useEnvironmentScope } from "../state/session";
import { useAtomCommand } from "../state/use-atom-command";
import { useOrchestrationCommand } from "../state/use-orchestration-command";
import { ProjectFavicon } from "./ProjectFavicon";
import { ProjectFaviconPickerDialog } from "./settings/ProjectFaviconPickerDialog";

export type FactoryProfile = {
  description: string;
  audience: string;
  agents: string;
  run: string;
  test: string;
  goals: string;
  architecture: string;
  design: string;
  rules: string;
  checks: string;
};

export const FACTORY_PROFILE_FIELDS = [
  ["description", "Description"],
  ["audience", "Target audience"],
  ["goals", "Product goals"],
  ["architecture", "Architecture"],
  ["design", "Design principles"],
  ["rules", "Guardrails and business rules"],
  ["agents","Agent instructions"],
  ["checks", "Test standards and validation"],
  ["run","Run project command"],
  ["test","Deterministic test command"],
] as const;

type LogoChoice =
  | { kind: "unchanged" }
  | { kind: "automatic" }
  | { kind: "repository"; path: string }
  | { kind: "upload"; file: File; path: string };

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

function readLogoBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = () => {
      const value = reader.result;
      if (typeof value !== "string" || !value.includes(",")) {
        reject(new Error("Could not read the selected image."));
      } else {
        resolve(value.slice(value.indexOf(",") + 1));
      }
    };
    reader.readAsDataURL(file);
  });
}

function commandError(result: Parameters<typeof squashAtomCommandFailure>[0]): Error {
  const cause = squashAtomCommandFailure(result);
  return cause instanceof Error ? cause : new Error("Could not save the project.");
}

export function FactoryProjectEditor(props: {
  project: EnvironmentProject;
  profile: FactoryProfile;
  onCancel: () => void;
  onSaved: (profile: FactoryProfile) => boolean;
}) {
  const { project } = props;
  const [title, setTitle] = useState(project.title);
  const [profile, setProfile] = useState({ ...props.profile });
  const [logo, setLogo] = useState<LogoChoice>({ kind: "unchanged" });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const canUpdate = useEnvironmentScope(project.environmentId, AuthOrchestrationOperateScope);
  const canWriteFiles = useEnvironmentScope(project.environmentId, AuthFilesystemWriteScope);
  const config = useEnvironments().environments.find(e => e.environmentId === project.environmentId)?.serverConfig;
  const actions = useProjectScriptSettings(config ? [{
    environmentId: project.environmentId, settings: config.settings, keybindings: config.keybindings, project
  }] : []);
  const update = useOrchestrationCommand(projectEnvironment.update, { reportFailure: false });
  const writeFile = useAtomCommand(projectEnvironment.writeFile, { reportFailure: false });

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function chooseUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const extension = /\.(png|jpe?g|webp|svg|ico)$/i.exec(file.name)?.[1]?.toLowerCase();
    if (!extension || file.size > MAX_LOGO_BYTES || file.size === 0) {
      setError("Choose a PNG, JPEG, WebP, SVG or ICO image up to 2 MB.");
      return;
    }
    setError(null);
    setPreviewUrl(URL.createObjectURL(file));
    setLogo({ kind: "upload", file, path: "factory-logo-" + randomUUID() + "." + extension });
  }

  async function save() {
    if (!title.trim() || !canUpdate || submitting.current) return;
    if (logo.kind === "upload" && !canWriteFiles) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      let faviconPath: string | null | undefined;
      if (logo.kind === "upload") {
        const written = await writeFile({
          environmentId: project.environmentId,
          input: {
            cwd: project.workspaceRoot, relativePath: logo.path,
            contents: await readLogoBase64(logo.file), encoding: "base64",
          },
        });
        if (written._tag === "Failure") throw commandError(written);
        faviconPath = logo.path;
      } else if (logo.kind === "repository") {
        faviconPath = logo.path;
      } else if (logo.kind === "automatic") {
        faviconPath = null;
      }
      const changed = (["run","test"] as const).filter(field => profile[field].trim() !== props.profile[field].trim());
      if (changed.length) {
        const saved = await actions.persist(current => {
          const scripts = [...current];
          for (const field of changed) {
            const command = profile[field].trim();
            const id = "factory-" + field + "-" + project.id;
            const existing = scripts.findIndex(script => script.id === id);
            if (existing !== -1) scripts.splice(existing, 1);
            if (command) scripts.push({
              id, command, name: field === "run" ? "Run project" : "Run tests",
              icon: field === "run" ? "play" : "test", runOnWorktreeCreate: false,
            });
          }
          return scripts;
        });
        if (saved._tag === "Failure") throw commandError(saved);
      }
      const result = await update({
        environmentId: project.environmentId,
        input: {
          projectId: project.id,
          title: title.trim(),
          ...(faviconPath === undefined ? {} : { faviconPath, projectIcon: null }),
        },
      });
      if (result._tag === "Failure") throw commandError(result);
      if (faviconPath !== undefined) {
        refreshProjectFaviconUrl({
          environmentId: project.environmentId, cwd: project.workspaceRoot, faviconPath,
        });
      }
      if (props.onSaved(profile) && logo.kind === "upload") setLogo({ kind: "unchanged" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the project.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const preview = logo.kind === "repository"
    ? { ...project, faviconPath: logo.path, projectIcon: null }
    : logo.kind === "automatic"
      ? { ...project, faviconPath: null, projectIcon: null }
      : project;

  return (
    <div className="ff-editor">
      <label className="ff-field">Project name
        <input value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <section className="ff-section">
        <h3>Project logo</h3>
        <div className="ff-logo-preview">
          {logo.kind === "upload" && previewUrl
            ? <img className="ff-upload-preview" src={previewUrl} alt="" />
            : <ProjectFavicon project={preview} className="size-9" />}
          <span className="ff-muted">{logo.kind === "upload" ? logo.file.name : logo.kind === "repository" ? logo.path : logo.kind === "automatic" ? "Automatic repository icon" : "Current icon"}</span>
        </div>
        <div className="ff-actions">
          <button disabled={busy || !canUpdate} onClick={() => setPickerOpen(true)}>Choose from repo</button>
          <button disabled={busy || !canUpdate || !canWriteFiles} onClick={() => fileInput.current?.click()}>Upload logo</button>
          <button disabled={busy || !canUpdate} onClick={() => setLogo({ kind: "automatic" })}>Use repo default</button>
        </div>
        <input ref={fileInput} type="file" accept=".png,.jpg,.jpeg,.webp,.svg,.ico" hidden onChange={chooseUpload} />
        <p className="ff-muted">Uploads are saved in the project folder when you save.</p>
      </section>
      {FACTORY_PROFILE_FIELDS.map(([key, label]) => (
        <label className="ff-field" key={key}>{label}
          <textarea maxLength={16000} value={profile[key]} rows={3} onChange={(event) => setProfile({ ...profile, [key]: event.target.value })} />
        </label>
      ))}
      <p className="ff-muted">Changed commands become manual T3 project actions. Guidance is local until exported and committed. Keep secrets out of these fields.</p>
      {error && <p role="alert" className="ff-alert">{error}</p>}
      {!canUpdate && <p className="ff-alert">Project editing permission is required.</p>}
      <div className="ff-actions">
        <button className="ff-primary" disabled={busy || !title.trim() || !canUpdate || (logo.kind === "upload" && !canWriteFiles)} onClick={() => void save()}>
          {busy ? "Saving…" : "Save project"}
        </button>
        <button disabled={busy} onClick={props.onCancel}>Cancel</button>
      </div>
      <ProjectFaviconPickerDialog cwd={project.workspaceRoot} environmentId={project.environmentId}
        projectName={project.title} open={pickerOpen} onOpenChange={setPickerOpen}
        onSelect={(path) => setLogo({ kind: "repository", path })} />
    </div>
  );
}
