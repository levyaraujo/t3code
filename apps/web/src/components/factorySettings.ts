import { useMemo, useSyncExternalStore } from "react";
import { useProjects } from "../state/entities";
import { belongsTo, defaults, type Company } from "./factoryPolicy";
import type { FactoryProfile } from "./FactoryProjectEditor";
import type { Stage } from "./FactoryScene";

export type Settings = {
  companies: Record<string, Company>;
  companyId: string;
  assignments: Record<string, string>;
  profiles: Record<string, FactoryProfile>;
  stages: Record<string, Stage>;
};
const STORAGE_KEY = "factory-floor:settings:v1";

function readSettings(raw: string): Settings {
  const initial = { companies: { default: defaults }, companyId: "default", assignments: {} };
  try {
    const value = JSON.parse(raw) as Partial<Settings>;
    return {
      companies: value.companies ?? initial.companies,
      companyId: value.companyId ?? initial.companyId,
      assignments: value.assignments ?? {},
      profiles: value.profiles ?? {},
      stages: value.stages ?? {},
    };
  } catch {
    return { ...initial, profiles: {}, stages: {} };
  }
}
export function projectKey(environmentId: string, projectId: string) {
  return JSON.stringify([environmentId, projectId]);
}

function snapshot() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "{}";
  } catch {
    return "{}";
  }
}

function subscribe(onChange: () => void) {
  const storage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", storage);
  window.addEventListener(STORAGE_KEY, onChange);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener(STORAGE_KEY, onChange);
  };
}

export function saveFactorySettings(next: Settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(STORAGE_KEY));
}

export function useFactoryWorkspace() {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "{}");
  const settings = useMemo(() => readSettings(raw), [raw]);
  const projects = useProjects().filter(
    (project) =>
      !project.archivedAt &&
      !project.isScratch &&
      belongsTo(
        settings.assignments,
        projectKey(project.environmentId, project.id),
        settings.companyId,
      ),
  );
  return { settings, projects, company: settings.companies[settings.companyId] ?? defaults };
}
