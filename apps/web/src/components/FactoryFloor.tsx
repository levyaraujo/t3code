import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  threadRuntimeIsActive,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import { useRouter, useSearch } from "@tanstack/react-router";
import { useState, type KeyboardEvent } from "react";

import { useNewThreadHandler } from "../hooks/useHandleNewThread";
import { isElectron } from "../env";
import { WorkspacePageHeader } from "./WorkspacePageHeader";
import { SidebarTrigger } from "./ui/sidebar";
import { FactoryProjectWizard } from "./FactoryProjectWizard";
import { FactoryProjectEditor, FACTORY_PROFILE_FIELDS, type FactoryProfile } from "./FactoryProjectEditor";
import { ProjectFavicon, type ProjectFaviconProject } from "./ProjectFavicon";
import { useProjects, useVisibleThreadShells } from "../state/entities";
import { buildThreadRouteParams } from "../threadRoutes";

const STATIONS = [
  { id: "backlog", name: "Backlog", x: 125, y: 143, description: "Incoming work" },
  { id: "plan", name: "Planning", x: 305, y: 212, description: "Requirements and design" },
  { id: "build", name: "Development", x: 486, y: 143, description: "Implementation" },
  { id: "review", name: "Review", x: 666, y: 212, description: "Code inspection" },
  { id: "qa", name: "QA / CI", x: 846, y: 143, description: "Validation" },
  { id: "release", name: "Release", x: 1026, y: 212, description: "Delivery" },
] as const;
type Station = (typeof STATIONS)[number]["id"];
type Profile = FactoryProfile;
type Settings = {
  profiles: Record<string, Profile>;
  stages: Record<string, Station>;
};
const EMPTY_PROFILE: Profile = {
  goals: "",
  architecture: "",
  design: "",
  rules: "",
  checks: "",
};
const FIELDS = FACTORY_PROFILE_FIELDS;
const COLORS = ["#a78bfa", "#5ca3fa", "#39d6a0", "#45c8df", "#e47aaa", "#f6a34b"];
const STORAGE_KEY = "factory-floor:settings:v1";

function readSettings(): Settings {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Settings>;
    return { profiles: value.profiles ?? {}, stages: value.stages ?? {} };
  } catch {
    return { profiles: {}, stages: {} };
  }
}
function projectKey(environmentId: string, projectId: string) {
  return JSON.stringify([environmentId, projectId]);
}
function threadKey(thread: EnvironmentThreadShell) {
  return JSON.stringify([thread.environmentId, thread.id]);
}
function stationFor(thread: EnvironmentThreadShell, settings: Settings): Station {
  return settings.stages[threadKey(thread)] ?? (threadRuntimeIsActive(thread.runtime) ? "build" : "backlog");
}
function contextPrompt(profile: Profile, task: string) {
  const sections = FIELDS.map(([key, label]) => "## " + label + "\n" + (profile[key].trim() || "Read the repository instructions."));
  return [
    "# Project guidance",
    "Read AGENTS.md and relevant repository documentation first. Follow the project guidance below. Surface conflicts before changing architecture or design.",
    ...sections,
    "## Task\n" + task.trim(),
    "Work in an isolated worktree. Add or update tests and report validation results. Do not deploy to production.",
  ].join("\n\n");
}

function points(values: ReadonlyArray<readonly [number, number]>) {
  return values.map(([x, y]) => x + "," + y).join(" ");
}
function Box({ x, y, w, d, h, color = "#59616b" }: {
  x: number; y: number; w: number; d: number; h: number; color?: string;
}) {
  return (
    <g>
      <polygon points={points([[x-w,y-h],[x,y-d-h],[x+w,y-h],[x,y+d-h]])} fill={color} />
      <polygon points={points([[x-w,y-h],[x,y+d-h],[x,y+d],[x-w,y]])} fill="#343a42" />
      <polygon points={points([[x,y+d-h],[x+w,y-h],[x+w,y],[x,y+d]])} fill="#242a31" />
      <polyline points={points([[x-w,y-h],[x,y+d-h],[x+w,y-h]])} fill="none" stroke="#87919b" strokeOpacity=".34" />
    </g>
  );
}
function Platform({ x, y, w = 100, d = 46 }: { x: number; y: number; w?: number; d?: number }) {
  return (
    <g>
      <polygon points={points([[x-w,y],[x,y-d],[x+w,y],[x,y+d]])} fill="#282c30" stroke="#41464c" />
      <polygon points={points([[x-w,y],[x,y+d],[x,y+d+8],[x-w,y+8]])} fill="#1c2024" />
      <polygon points={points([[x,y+d],[x+w,y],[x+w,y+8],[x,y+d+8]])} fill="#171b1e" />
    </g>
  );
}
function Building({ x, y, station }: { x: number; y: number; station: Station }) {
  if (station === "backlog") {
    return <g>{[-1, 0, 1].flatMap((row) => [-1, 0, 1].map((col) => (
      <Box key={row + ":" + col} x={x + (col-row)*20} y={y + (col+row)*9} w={18} d={8} h={30 + ((row+col+4)%3)*10} color="#858b92" />
    )))}</g>;
  }
  if (station === "build") {
    return <g>
      <Box x={x} y={y} w={46} d={21} h={41} color="#707781" />
      {[-24, 0, 24].map((offset) => <Box key={offset} x={x+offset} y={y-30-Math.abs(offset)/3} w={9} d={4} h={18} color="#9299a1" />)}
    </g>;
  }
  if (station === "qa") {
    return <g>
      <Box x={x} y={y} w={34} d={16} h={59} color="#777e86" />
      {[-12, 12].map((offset) => <ellipse key={offset} cx={x+offset} cy={y-62} rx="8" ry="4" fill="#343a40" />)}
    </g>;
  }
  if (station === "release") {
    return <g>
      <Box x={x-14} y={y-4} w={33} d={15} h={32} color="#818891" />
      <Box x={x+22} y={y+9} w={17} d={8} h={17} color="#6a737d" />
    </g>;
  }
  if (station === "review") {
    return <g>
      <Box x={x} y={y} w={34} d={15} h={12} />
      <Box x={x-16} y={y-8} w={8} d={4} h={35} />
      <Box x={x+16} y={y-8} w={8} d={4} h={35} />
      <Box x={x} y={y-38} w={35} d={15} h={10} color="#737b83" />
    </g>;
  }
  return <g>
    <Box x={x} y={y} w={37} d={17} h={14} color="#747c85" />
    <Box x={x} y={y-13} w={24} d={11} h={8} color="#424a52" />
  </g>;
}
function FactoryMap({ projects, threads, settings, selected, onStation, onProject }: {
  projects: ReadonlyArray<{ key: string; title: string; color: string; iconProject: ProjectFaviconProject }>;
  threads: ReadonlyArray<EnvironmentThreadShell>;
  settings: Settings;
  selected: string | null;
  onStation: (station: Station) => void;
  onProject: (key: string) => void;
}) {
  const colors = new Map(projects.map((project) => [project.key, project.color]));
  const activate = (event: KeyboardEvent<SVGGElement>, action: () => void) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); action(); }
  };
  return (
    <svg className="ff-map" viewBox={"0 0 1160 " + Math.max(520, 490 + Math.floor(Math.max(0, projects.length - 1) / 6) * 105)} role="group" aria-label="Interactive software factory floor">
      <defs>
        <pattern id="ff-grid" width="100" height="50" patternUnits="userSpaceOnUse">
          <path d="M0 0 L100 50 M100 0 L0 50" stroke="#33383b" strokeWidth="1" opacity=".55" />
        </pattern>
      </defs>
      <rect width="1160" height="520" fill="url(#ff-grid)" />
      {STATIONS.slice(0, -1).map((station, index) => {
        const next = STATIONS[index+1]!;
        return <path key={station.id} d={"M"+(station.x+72)+" "+station.y+" L"+(next.x-72)+" "+next.y}
          stroke="#4a5055" strokeWidth="12" strokeLinecap="square" />;
      })}
      {STATIONS.map((station) => {
        const items = threads.filter((thread) => stationFor(thread, settings) === station.id);
        const action = () => onStation(station.id);
        return <g key={station.id} role="button" tabIndex={0} aria-label={station.name + ", " + items.length + " threads"}
          onClick={action} onKeyDown={(event) => activate(event, action)} className="ff-hit">
          <Platform x={station.x} y={station.y} />
          {selected === station.id && <polygon points={points([[station.x-100,station.y],[station.x,station.y-46],[station.x+100,station.y],[station.x,station.y+46]])}
            fill="none" stroke="#f6a34b" strokeWidth="2" />}
          <Building x={station.x} y={station.y-3} station={station.id} />
          {items.slice(0, 5).map((thread, index) => (
            <Box key={threadKey(thread)} x={station.x-45+index*19} y={station.y+18+index*2} w={10} d={5} h={12}
              color={colors.get(projectKey(thread.environmentId, thread.projectId)) ?? "#8a9098"} />
          ))}
          <rect x={station.x-68} y={station.y+55} width="136" height="25" rx="12" fill="#1b1e21" stroke="#42474c" />
          <text x={station.x} y={station.y+72} textAnchor="middle" fill="#eceef0" fontSize="13" fontWeight="600">{station.name}</text>
          <text x={station.x} y={station.y+95} textAnchor="middle" fill="#a1a7ae" fontSize="12">{items.length} threads</text>
        </g>;
      })}
      <text x="30" y="352" fill="#a1a7ae" fontSize="12" letterSpacing="2">PROJECT HEADQUARTERS</text>
      {projects.map((project, index) => {
        const x = 115 + (index % 6)*185;
        const y = 415 + Math.floor(index / 6)*105;
        const action = () => onProject(project.key);
        return <g key={project.key} role="button" tabIndex={0} aria-label={"Project " + project.title}
          className="ff-hit" onClick={action} onKeyDown={(event) => activate(event, action)}>
          <Platform x={x} y={y} w={73} d={30} />
          <Box x={x} y={y-5} w={30} d={14} h={29} color={project.color} />
          <Box x={x} y={y-31} w={15} d={7} h={9} color={project.color} />
          <foreignObject x={x-13} y={y-60} width={26} height={26} className="ff-map-logo">
            <div><ProjectFavicon project={project.iconProject} className="size-6" /></div>
          </foreignObject>
          <text x={x} y={y+49} textAnchor="middle" fill="#e4e7eb" fontSize="13" fontWeight="600">{project.title.slice(0, 22)}</text>
        </g>;
      })}
    </svg>
  );
}

function FactoryThreadList({ items, projects, onSelect }: {
  items: ReadonlyArray<EnvironmentThreadShell>;
  projects: ReadonlyArray<{ key: string; title: string; color: string }>;
  onSelect: (key: string) => void;
}) {
  const [browsing, setBrowsing] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(15);
  const sorted = items.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const matches = browsing
    ? sorted.filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase()))
    : sorted;
  const shown = matches.slice(0, browsing ? limit : 5);
  return (
    <div className="ff-list">
      {items.length === 0 && <p className="ff-muted">No threads here yet.</p>}
      {browsing && <input aria-label="Search threads" placeholder="Search threads…" value={query}
        onChange={(event) => { setQuery(event.target.value); setLimit(15); }} />}
      {browsing && matches.length === 0 && <p className="ff-muted">No matching threads.</p>}
      {shown.map((item) => {
        const project = projects.find((p) => p.key === projectKey(item.environmentId, item.projectId));
        return (
          <button key={threadKey(item)} className="ff-list-item" onClick={() => onSelect(threadKey(item))}>
            <span className="ff-dot" style={{ background: project?.color }} />
            <span><strong>{item.title}</strong><small>{project?.title ?? "Project"}</small></span>
            {(item.hasPendingApprovals || item.hasPendingUserInput) && <span className="ff-alert">Needs you</span>}
          </button>
        );
      })}
      {!browsing && items.length > 5 && <button onClick={() => setBrowsing(true)}>Search and browse all {items.length}</button>}
      {browsing && <>
        {matches.length > limit && <button onClick={() => setLimit(limit + 15)}>Load more</button>}
        <button onClick={() => { setBrowsing(false); setQuery(""); setLimit(15); }}>Show less</button>
      </>}
    </div>
  );
}

export function FactoryFloor() {
  const projects = useProjects().filter((project) => !project.archivedAt && !project.isScratch);
  const threads = useVisibleThreadShells().filter((thread) => !thread.archivedAt);
  const router = useRouter();
  const newThread = useNewThreadHandler();
  const [settings, setSettings] = useState(readSettings);
  const { view, item } = useSearch({ from: "/_chat/factory" });
  const selection = view && item ? { kind: view, key: item } : null;
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [creatingProject, setCreatingProject] = useState(false);
  const [taskDraft, setTaskDraft] = useState<{ key: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const indexed = projects.map((project, index) => ({
    ...project,
    key: projectKey(project.environmentId, project.id),
    color: COLORS[index % COLORS.length]!,
    iconProject: project,
  }));
  const visibleProjects = indexed.filter((project) => filter === "all" || project.key === filter);
  const visibleKeys = new Set(visibleProjects.map((project) => project.key));
  const visibleThreads = threads.filter((thread) => visibleKeys.has(projectKey(thread.environmentId, thread.projectId)));
  const project = selection?.kind === "project" ? indexed.find((item) => item.key === selection.key) : undefined;
  const task = taskDraft !== null && taskDraft.key === project?.key ? taskDraft.text : "";
  const thread = selection?.kind === "thread" ? visibleThreads.find((item) => threadKey(item) === selection.key) : undefined;
  const station = selection?.kind === "station" ? STATIONS.find((item) => item.id === selection.key) : undefined;
  const profile = project ? settings.profiles[project.key] ?? EMPTY_PROFILE : EMPTY_PROFILE;
  const attention = visibleThreads.filter((item) => item.hasPendingApprovals || item.hasPendingUserInput);
  const active = visibleThreads.filter((item) => threadRuntimeIsActive(item.runtime));
  const select = (kind: "project" | "station" | "thread", key: string) => {
    void router.navigate({ to: "/factory", search: { view: kind, item: key }, replace: true });
    setEditing(null);
    setTaskDraft(null);
    setError(null);
  };
  const save = (next: Settings) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSettings(next);
      setError(null);
      return true;
    } catch {
      setError("Could not save factory settings on this device.");
      return false;
    }
  };
  const openThread = (item: EnvironmentThreadShell) => {
    void router.navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(item.environmentId, item.id)),
    });
  };
  const start = async () => {
    if (!project || !task.trim() || opening) return;
    setOpening(true);
    setError(null);
    try {
      const result = await newThread(scopeProjectRef(project.environmentId, project.id), {
        envMode: "worktree",
        environmentSelection: "manual",
        prompt: contextPrompt(profile, task),
      });
      if (result === null) setError("Could not open the project draft. Check the environment connection.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open the project draft.");
    } finally {
      setOpening(false);
    }
  };
  const threadList = (items: ReadonlyArray<EnvironmentThreadShell>) => (
    <FactoryThreadList key={selection?.kind + ":" + selection?.key} items={items} projects={indexed} onSelect={(key) => select("thread", key)} />
  );
  const projectThreads = project
    ? visibleThreads.filter((item) => projectKey(item.environmentId, item.projectId) === project.key)
    : [];
  const projectAttention = projectThreads.filter((item) => item.hasPendingApprovals || item.hasPendingUserInput);
  const projectActive = projectThreads.filter((item) =>
    threadRuntimeIsActive(item.runtime) && !item.hasPendingApprovals && !item.hasPendingUserInput,
  );
  const projectOther = projectThreads.filter((item) =>
    !threadRuntimeIsActive(item.runtime) && !item.hasPendingApprovals && !item.hasPendingUserInput,
  );
  return (
    <main className="ff-root">
      <style>{FACTORY_CSS}</style>
      {isElectron && <WorkspacePageHeader electron className="ff-desktop-titlebar">
        <SidebarTrigger aria-label="Toggle sidebar" className="[-webkit-app-region:no-drag]" />
        <span className="ff-desktop-title">Company / Factory floor</span>
      </WorkspacePageHeader>}
      <header className="ff-header">
        <div><div className="ff-eyebrow">COMPANY OPERATIONS</div><h1>Factory floor</h1></div>
        <div className="ff-controls">
          <select aria-label="Filter by project" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">All projects</option>
            {indexed.map((item) => <option key={item.key} value={item.key}>{item.title}</option>)}
          </select>
          <button className="ff-primary" onClick={() => setCreatingProject(true)}>New project</button>
          <button onClick={() => select("station", "backlog")}>Browse work</button>
        </div>
      </header>
      {creatingProject && <FactoryProjectWizard onClose={() => setCreatingProject(false)}
        onCreated={(environmentId, projectId, brief) => {
          const key = projectKey(environmentId, projectId);
          save({ ...settings, profiles: { ...settings.profiles, [key]: {
            goals: [brief.description, brief.audience, brief.goals].filter(Boolean).join("\n\n"),
            architecture: brief.architecture, design: brief.design,
            rules: [brief.rules, brief.agents].filter(Boolean).join("\n\n"),
            checks: brief.checks,
          } } });
          setCreatingProject(false);
          setFilter("all");
          select("project", key);
        }} />}
      <div className="ff-metrics">
        <span><b>{visibleProjects.length}</b> projects</span>
        <span><b>{active.length}</b> active threads</span>
        <button onClick={() => select("station", "attention")}><b>{attention.length}</b> need attention</button>
      </div>
      <div className="ff-body">
        <section className="ff-canvas" aria-label="Factory map">
          <FactoryMap projects={visibleProjects} threads={visibleThreads} settings={settings}
            selected={selection?.kind === "station" ? selection.key : null}
            onStation={(id) => select("station", id)} onProject={(key) => select("project", key)} />
          {visibleProjects.length === 0 && <p className="ff-empty">Create a project to add its headquarters to the factory.</p>}
          <div className="ff-legend">
            {visibleProjects.map((item) => <button key={item.key} onClick={() => select("project", item.key)}>
              <span className="ff-dot" style={{ background: item.color }} />{item.title}
            </button>)}
          </div>
          <p className="ff-caption">Station assignments are manual. Active threads start in Development. Other threads start in Backlog.</p>
        </section>
        {selection && <aside className="ff-panel">
          <button className="ff-close" aria-label="Close inspector" onClick={() => {
            void router.navigate({ to: "/factory", search: { view: undefined, item: undefined }, replace: true });
            setEditing(null);
          }}>×</button>
          {project && <>
            <div className="ff-eyebrow">PROJECT HEADQUARTERS</div>
            <h2><ProjectFavicon project={project} className="size-7" />{project.title}</h2>
            <p className="ff-muted ff-path">{project.workspaceRoot}</p>
            {editing === project.key ? <FactoryProjectEditor key={project.key} project={project} profile={profile}
              onCancel={() => setEditing(null)}
              onSaved={(nextProfile) => {
                const saved = save({ ...settings, profiles: { ...settings.profiles, [project.key]: nextProfile } });
                if (saved) setEditing(null);
                return saved;
              }} /> : <>
              {FIELDS.map(([key, label]) => <section className="ff-section" key={key}>
                <h3>{label}</h3><p>{profile[key] || "Use repository instructions."}</p>
              </section>)}
              <button onClick={() => setEditing(project.key)}>Edit project</button>
              <section className="ff-section">
                <h3>Start a task</h3>
                <textarea aria-label="Task description" placeholder="Describe the work and acceptance criteria…" value={task}
                  onChange={(event) => setTaskDraft({ key: project.key, text: event.target.value })} rows={4} />
                <button className="ff-primary" disabled={!task.trim() || opening} onClick={() => void start()}>
                  {opening ? "Opening…" : "Open worktree draft"}
                </button>
                <p className="ff-muted">Opens a T3 draft with this guidance. Review and send it in the composer.</p>
              </section>
              <section className="ff-section"><h3>Current work</h3>
                {projectAttention.length === 0 && projectActive.length === 0
                  ? <p className="ff-muted">No active work or pending requests.</p>
                  : <>
                    {projectAttention.length > 0 && <>
                      <p className="ff-alert">Needs attention · {projectAttention.length}</p>
                      {threadList(projectAttention)}
                    </>}
                    {projectActive.length > 0 && <>
                      <p className="ff-muted">Active · {projectActive.length}</p>
                      {threadList(projectActive)}
                    </>}
                  </>}
              </section>
              {projectOther.length > 0 && <details className="ff-section">
                <summary>Browse other threads ({projectOther.length})</summary>
                {threadList(projectOther)}
              </details>}
            </>}
          </>}
          {station && <>
            <div className="ff-eyebrow">FACTORY STATION</div><h2>{station.name}</h2>
            <p className="ff-muted">{station.description}</p>
            {threadList(visibleThreads.filter((item) => stationFor(item, settings) === station.id))}
          </>}
          {selection.key === "attention" && <>
            <div className="ff-eyebrow">APPROVALS</div><h2>Needs attention</h2>{threadList(attention)}
          </>}
          {thread && <>
            <div className="ff-eyebrow">THREAD INSPECTOR</div><h2>{thread.title}</h2>
            <p className="ff-muted">{thread.branch ?? "No branch reported"}</p>
            {(thread.hasPendingApprovals || thread.hasPendingUserInput) && <p className="ff-alert">This thread needs your attention.</p>}
            <label className="ff-field">Factory station
              <select value={stationFor(thread, settings)} onChange={(event) => {
                const stage = STATIONS.find((item) => item.id === event.target.value)?.id;
                if (stage) save({ ...settings, stages: { ...settings.stages, [threadKey(thread)]: stage } });
              }}>{STATIONS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            </label>
            <button className="ff-primary" onClick={() => openThread(thread)}>Open T3 thread</button>
          </>}
          {error && <p role="alert" className="ff-alert">{error}</p>}
        </aside>}
      </div>
    </main>
  );
}

const FACTORY_CSS = `
.ff-root{box-sizing:border-box;flex:1 1 0%;width:100%;min-width:0;max-width:none;height:100dvh;min-height:0;background:#111315;color:#e5e7eb;font-family:Inter,system-ui,sans-serif;padding:24px;overflow:auto;color-scheme:dark}
.ff-root *{box-sizing:border-box}
.ff-header,.ff-controls,.ff-metrics,.ff-actions,.ff-legend{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ff-desktop-titlebar{position:sticky;top:0;z-index:3;margin:-24px -24px 20px;background:#111315;border-bottom:1px solid #353a40}
.ff-desktop-title{font-size:13px;font-weight:600;color:#c3c9d1}
.ff-root .ff-desktop-titlebar button{background:transparent;border:0;padding:6px}
.ff-header{justify-content:space-between;margin-bottom:18px}
.ff-eyebrow{color:#a0a8b3;font-size:10px;letter-spacing:.16em;font-weight:700}
.ff-root h1{font-size:30px;letter-spacing:-.045em;margin:4px 0 0;font-weight:650}
.ff-root h2{font-size:23px;letter-spacing:-.035em;margin:8px 0;display:flex;align-items:center;gap:9px}
.ff-root h3{font-size:13px;font-weight:650;margin:0 0 6px}
.ff-root button,.ff-root select,.ff-root textarea,.ff-root input{font:inherit;color:inherit;background:#202428;border:1px solid #3b4148;border-radius:8px}
.ff-root button,.ff-root select{padding:8px 12px;cursor:pointer;font-size:13px}
.ff-root button:hover,.ff-root select:hover{border-color:#82909d;background:#292e33}
.ff-root button:focus-visible,.ff-root select:focus-visible,.ff-root textarea:focus-visible,.ff-hit:focus-visible{outline:2px solid #f6a34b;outline-offset:3px}
.ff-root button:disabled{opacity:.45;cursor:not-allowed}
.ff-metrics{margin-bottom:16px;color:#aeb5bd;font-size:13px}
.ff-metrics>span,.ff-metrics>button{padding:7px 11px;background:#1b1e21;border:1px solid #343a40;border-radius:20px}
.ff-metrics b{color:#f2f4f6;margin-right:3px}
.ff-body{display:block;position:relative;width:100%;min-width:0}
.ff-canvas{width:100%;min-width:0;border:1px solid #353a40;border-radius:15px;background:#141719;overflow:hidden}
.ff-map{width:100%;height:auto;display:block}
.ff-hit{cursor:pointer}
.ff-hit:hover>polygon:first-child,.ff-hit:focus-visible>polygon:first-child{stroke:#f6a34b;stroke-width:2px}
.ff-legend{padding:12px 16px;border-top:1px solid #30353a}
.ff-legend button{display:flex;gap:7px;align-items:center;border:0;background:transparent;padding:4px 7px}
.ff-dot{width:9px;height:9px;display:inline-block;border-radius:3px;flex:none}
.ff-caption,.ff-muted{color:#a3abb5;font-size:12px;line-height:1.5}
.ff-caption,.ff-empty{margin:0;padding:0 16px 14px}
.ff-panel{width:min(390px,100%);max-width:100%;position:absolute;right:0;top:0;z-index:2;box-shadow:0 12px 40px #0008;background:#1a1d20;border:1px solid #353a40;border-radius:15px;padding:20px;max-height:calc(100dvh - 170px);overflow:auto}
.ff-panel>.ff-eyebrow{padding-right:25px}
.ff-root .ff-close{position:absolute;right:12px;top:12px;padding:2px 9px;font-size:21px}
.ff-section{border-top:1px solid #343a40;margin-top:16px;padding-top:14px}
.ff-section p{font-size:13px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;margin:5px 0 10px}
.ff-path{overflow-wrap:anywhere}
.ff-field{display:grid;gap:6px;margin:12px 0;font-size:13px;font-weight:600}
.ff-root textarea{resize:vertical;display:block;width:100%;padding:9px;margin-bottom:8px;font-size:13px;line-height:1.5}
.ff-root .ff-primary{background:#f6a34b;color:#171717;border-color:#f6a34b;font-weight:650}
.ff-root .ff-primary:hover:not(:disabled),.ff-root .ff-primary:active:not(:disabled){background:#ffb86b;color:#171717;border-color:#ffb86b}
.ff-list{display:grid;gap:7px;margin:12px 0}
.ff-list input{width:100%;padding:8px;font-size:13px}
.ff-section summary{cursor:pointer;font-size:13px;font-weight:600;color:#b8c0ca}
.ff-root .ff-list-item{display:flex;align-items:center;text-align:left;gap:9px;width:100%;padding:10px}
.ff-list-item strong,.ff-list-item small{display:block;overflow-wrap:anywhere}
.ff-list-item small{color:#a3abb5;margin-top:3px}
.ff-alert{color:#ffb46a;font-size:12px}
.ff-wizard{position:fixed;inset:0;margin:auto;width:min(520px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;padding:24px;background:#1a1d20;color:#e5e7eb;border:1px solid #444b53;border-radius:16px}
.ff-wizard::backdrop{background:rgba(0,0,0,.7)}
.ff-wizard input{padding:9px;width:100%}
.ff-wizard .ff-actions{justify-content:flex-end;margin-top:18px}
.ff-map-logo{pointer-events:none;overflow:visible}
.ff-map-logo>div{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:6px;background:#202428}
.ff-logo-preview,.ff-editor .ff-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.ff-logo-preview{margin:8px 0 12px}
.ff-upload-preview{width:36px;height:36px;object-fit:contain;border-radius:6px}
@media(max-width:900px){.ff-panel{width:min(390px,100%);max-height:calc(100dvh - 170px)}.ff-root{padding:14px}.ff-desktop-titlebar{margin:-14px -14px 14px}}
`;
