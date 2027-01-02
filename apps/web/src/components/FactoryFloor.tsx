import { scopeProjectRef, scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  threadRuntimeIsActive,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import { useRouter, useSearch } from "@tanstack/react-router";
import { useState,useRef,useEffect } from "react";

import { useNewThreadHandler } from "../hooks/useHandleNewThread";
import { isElectron } from "../env";
import {FactoryScene,stations,type Piece} from "./FactoryScene";
import {FactoryIntake} from "./FactoryIntake";
import {FactoryCompany} from "./FactoryCompany";
import {FactoryProfileFile} from "./FactoryProfileFile";
import {useFactoryTelemetry} from "./FactoryTelemetry";
import {belongsTo,defaults,roles,roleNames,stageOf,type Company,type Role} from "./factoryPolicy";
import {randomUUID} from "../lib/utils";
import {Contrast,SlidersHorizontal,ChevronDown,BookOpen,PanelLeft} from "lucide-react";
import {readIssueListPreferences} from "./issue/issueListPreferences";
import "./factory.css";

import { FactoryProjectWizard } from "./FactoryProjectWizard";
import { FactoryProjectEditor, FACTORY_PROFILE_FIELDS, type FactoryProfile } from "./FactoryProjectEditor";
import { ProjectFavicon } from "./ProjectFavicon";
import { useProjects, useVisibleThreadShells } from "../state/entities";
import { buildThreadRouteParams } from "../threadRoutes";

const STATIONS=stations.map(([id,name])=>({id,name}));
function needs(item:EnvironmentThreadShell){
  return item.hasPendingApprovals||item.hasPendingUserInput||item.hasActionableProposedPlan;
}
type Station = (typeof STATIONS)[number]["id"];
type Profile = FactoryProfile;
type Settings = {
  companies:Record<string,Company>;
  companyId:string;
  assignments:Record<string,string>;
  profiles: Record<string, Profile>;
  stages: Record<string, Station>;
};
const EMPTY_PROFILE: Profile = { description:"",audience:"",agents:"",run:"",test:"",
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
  const initial={companies:{default:defaults},companyId:"default",assignments:{}};
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Settings>;
    return { companies:value.companies??initial.companies,companyId:value.companyId??initial.companyId,assignments:value.assignments??{},profiles: value.profiles ?? {}, stages: value.stages ?? {} };
  } catch {
    return { ...initial,profiles: {}, stages: {} };
  }
}
function projectKey(environmentId: string, projectId: string) {
  return JSON.stringify([environmentId, projectId]);
}
function threadKey(thread: EnvironmentThreadShell) {
  return JSON.stringify([thread.environmentId, thread.id]);
}
function stationFor(thread: EnvironmentThreadShell, settings: Settings): Station {
  if(thread.workflowRun)return stageOf(thread.workflowRun.step);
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
            {needs(item) && <span className="ff-alert">{item.hasPendingApprovals?"Approval":item.hasPendingUserInput?"Question":"Plan"}</span>}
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
  const [group,setGroup]=useState(false);
  const [color,setColor]=useState("Project");
  const [term,search]=useState("");
  const [zoom,scale]=useState(1);
  const [fit,reset]=useState(0);
  const [light,theme]=useState(false);
  const [role,pick]=useState<Role>("Planner");
  const [intake,compose]=useState(false);
  const [now,tick]=useState(Date.now);
  const input=useRef<HTMLInputElement>(null);
  const company=settings.companies[settings.companyId]??defaults;
  useEffect(()=>{
    const timer=window.setInterval(()=>tick(Date.now()),30000);
    const key=(e:KeyboardEvent)=>{
      if(e.key==="/"&&!(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)&&!document.querySelector("dialog[open]")){
        e.preventDefault();input.current?.focus();
      }
    };
    window.addEventListener("keydown",key);
    return ()=>{window.clearInterval(timer);window.removeEventListener("keydown",key)};
  },[]);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const indexed = projects.filter(p=>belongsTo(settings.assignments,projectKey(p.environmentId,p.id),settings.companyId)).map((project, index) => ({
    ...project,
    key: projectKey(project.environmentId, project.id),
    color: COLORS[index % COLORS.length]!,

  }));
  const visibleProjects = indexed.filter((project) => filter === "all" || project.key === filter);
  const visibleKeys = new Set(visibleProjects.map((project) => project.key));
  const visibleThreads = threads.filter((thread) => visibleKeys.has(projectKey(thread.environmentId, thread.projectId)));
  const project = selection?.kind === "project" ? indexed.find((item) => item.key === selection.key) : undefined;

  const thread = selection?.kind === "thread" ? visibleThreads.find((item) => threadKey(item) === selection.key) : undefined;
  const station = selection?.kind === "station" ? STATIONS.find((item) => item.id === selection.key) : undefined;
  const profile={...EMPTY_PROFILE,...(project?settings.profiles[project.key]:undefined)};
  const telemetry=useFactoryTelemetry(visibleProjects);
  const query=term.trim().toLowerCase();
  const matches=(...values:string[])=>values.some(v=>v.toLowerCase().includes(query));
  const catalog=new Map(visibleProjects.map(p=>[p.key,p]));
  const runs=telemetry.runs.filter(r=>matches(r.title,r.project.title,r.workflow,r.progress?.step?.name??""));
  const live=runs.filter(run=>!run.endedAt);
  const pendingRuns=live.filter(run=>run.pending);
  const running=new Map(live.map(r=>[r.key,r]));
  const results=visibleThreads.filter(t=>matches(t.title,catalog.get(projectKey(t.environmentId,t.projectId))?.title??"",t.branch??""));
  const work=results.filter(t=>needs(t)||t.remoteWorking||threadRuntimeIsActive(t.runtime)||settings.stages[threadKey(t)]);
  const linkedRun=(t:EnvironmentThreadShell)=>t.workflowRun?JSON.stringify([t.workflowRun.environmentId,t.workflowRun.runId]):"";
  const waitingOnAgent=new Set(work.filter(needs).map(linkedRun));
  const queue=work.filter(t=>t.runtime?.status==="queued");
  const queuedRuns=live.filter(r=>r.status==="waiting"&&!r.pending);
  const paint=(base:string,pending:boolean,active:boolean,updated:string)=>{
    const age=now-Date.parse(updated);
    if(color==="Waiting time")return age>86400000?"#e57883":age>3600000?"#ffb459":"#54d6bc";
    if(color==="State")return pending?"#ff963d":active?"#58c4fa":"#9999a5";
    return base;
  };
  const pieces:Piece[]=work.flatMap(t=>{
    if(running.has(linkedRun(t)))return [];
    const key=projectKey(t.environmentId,t.projectId);
    const active=threadRuntimeIsActive(t.runtime);
    return [{key:threadKey(t),project:key,title:t.title,stage:stationFor(t,settings),color:paint(catalog.get(key)!.color,needs(t),active,t.updatedAt),pending:needs(t),queued:t.runtime?.status==="queued",running:active}];
  });
  for(const run of live){
    const pending=run.pending||waitingOnAgent.has(run.key);
    pieces.push({key:run.key,project:run.project.key,title:run.title,stage:run.stage,color:paint(run.project.color,pending,run.status==="running",run.updatedAt),pending,queued:queuedRuns.includes(run),running:run.status==="running"});
  }
  pieces.sort((a,b)=>Number(b.pending)-Number(a.pending));
  const activity=Array<number>(48).fill(0);
  for(const t of [...results,...runs]){
    const index=47-Math.floor((now-Date.parse(t.updatedAt))/1800000);
    if(index>=0&&index<48)activity[index]=activity[index]!+1;
  }
  const attention=results.filter(needs);
  const count=attention.length+pendingRuns.length;
  const hasFilters=filter!=="all"||!!query;
  const select = (kind: "project" | "station" | "thread", key: string) => {
    void router.navigate({ to: "/factory", search: { view: kind, item: key }, replace: true });
    setEditing(null);
    compose(false);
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
  const start = async (task:string) => {
    if (!project || !task.trim() || opening) return;
    setOpening(true);
    setError(null);
    try {
      const result = await newThread(scopeProjectRef(project.environmentId, project.id), {
        envMode: "worktree",
        requireApproval: true,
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
    ? threads.filter((item) => projectKey(item.environmentId, item.projectId) === project.key)
    : [];
  const projectAttention=projectThreads.filter(needs);
  const projectActive=projectThreads.filter(t=>!needs(t)&&threadRuntimeIsActive(t.runtime));
  const projectOther=projectThreads.filter(t=>!needs(t)&&!threadRuntimeIsActive(t.runtime));
  const inspect=(key:string)=>select("station",key);
  const close=()=>{void router.navigate({to:"/factory",search:{view:undefined,item:undefined},replace:true});setEditing(null);compose(false)};
  const open=(id:string)=>id.startsWith("[")?select("project",id):inspect(id);
  const chat=(key:string,specialist:Role)=>{select("project",key);pick(specialist);compose(true)};
  const newChat=(specialist:Role)=>{
    pick(specialist);
    if(visibleProjects.length===1)chat(visibleProjects[0]!.key,specialist);
    else inspect("intake");
  };
  const runList=(items:typeof runs)=><div className="ff-list">{items.map(r=><button key={r.key} className="ff-list-item" onClick={()=>void router.navigate({to:"/workflows",search:{env:r.environmentId,run:r.runId}})}>
    <span className="ff-dot" style={{background:r.project.color}}/><span><strong>{r.title||r.workflow}</strong><small>{r.project.title} · {r.progress?.step?.name} · {r.status}</small>
    <small>{r.progress?.done??0} steps done · {r.progress?.failed??0} failed</small>{r.detail&&<small>{r.detail}</small>}</span></button>)}</div>;
  const panel=selection?.kind==="station"?selection.key:"";
  const changeCompany=(id:string,next=settings)=>{
    if(save({...next,companyId:id})){setFilter("all");search("");close()}
  };
  return (
    <main className={"ff-root"+(light?" fx-light":"")+(isElectron?" fx-desktop":"")}>
      <header className="fx-bar">
        <button className="fx-brand" title="Company settings and wiki" onClick={()=>inspect("company")}><strong>{company.name}</strong><time>{new Date(now).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit",hour12:false})}</time></button>
        <button className="fx-attention" onClick={()=>inspect("attention")}>{count===1?"1 needs you":count+" need you"}{hasFilters?" · filtered":telemetry.unavailable?" · partial":""} <ChevronDown size={14}/></button>
        <button onClick={()=>inspect("queue")}>Queue · {queue.length+queuedRuns.length}</button>
        <label className="fx-find"><input ref={input} type="search" placeholder="Find on the floor" aria-label="Find on the floor" value={term} onChange={e=>{search(e.target.value);if(panel!=="search")inspect("search")}} onKeyDown={e=>{if(e.key==="Escape"){search("");close()}else if(e.key==="Enter")inspect("search")}}/><kbd>/</kbd></label>
        <div className="fx-switch"><span>Group by</span>{["Station","Project"].map((label,i)=><button key={label} aria-pressed={group===Boolean(i)} onClick={()=>{setGroup(Boolean(i));scale(1);reset(fit+1)}}>{label}</button>)}</div>
        <div className="fx-switch"><span>Color by</span>{["State","Waiting time","Project"].map(label=><button key={label} aria-pressed={color===label} onClick={()=>setColor(label)}>{label}</button>)}</div>
        <button className="fx-push" title="New project" aria-label="New project" onClick={()=>setCreatingProject(true)}>+ Project</button>
        <button title="Company wiki" aria-label="Company wiki" onClick={()=>inspect("company")}><BookOpen size={15}/></button>
        <button onClick={()=>newChat("Planner")}>New chat</button>
        <button onClick={()=>theme(!light)}><Contrast size={14}/>Theme</button>
      </header>
      {creatingProject && <FactoryProjectWizard onClose={() => setCreatingProject(false)}
        onCreated={(environmentId, projectId, brief) => {
          const key = projectKey(environmentId, projectId);
          setCreatingProject(false);
          setFilter("all");
          if(save({...settings,assignments:{...settings.assignments,[key]:settings.companyId},profiles:{...settings.profiles,[key]:{...EMPTY_PROFILE,...brief}}}))select("project",key);
        }} />}
      <div className="ff-body">
        <FactoryScene key={fit} pieces={pieces} projects={visibleProjects} group={group} meters={telemetry.meters} fuel={telemetry.fuel.slice(0,4)} devices={telemetry.environments.filter(e=>e.connection.phase==="connected").length} open={open} zoom={zoom} queue={queue.length+queuedRuns.length} roles={roleNames}/>
        <div className="fx-zoom"><button aria-label="Zoom in" onClick={()=>scale(Math.min(4,zoom+.25))}>+</button><button aria-label="Zoom out" onClick={()=>scale(Math.max(.5,zoom-.25))}>−</button><button onClick={()=>{reset(fit+1);scale(1)}}>Fit</button></div>
        {!indexed.length&&<button className="fx-create ff-primary" onClick={()=>setCreatingProject(true)}>+ New project</button>}
        {error&&!selection&&<p className="ff-alert" role="alert">{error}</p>}
        {selection && <aside key={selection.key+String(intake)} className="ff-panel" aria-label="Factory inspector">
          <button className="ff-close" aria-label="Close inspector" onClick={close}>×</button>
          {["company","create-company"].includes(panel)&&<>
            {panel==="company"&&<><label className="ff-field">Active company<select value={settings.companyId} onChange={e=>changeCompany(e.target.value)}>{Object.entries(settings.companies).map(([id,c])=><option value={id} key={id}>{c.name}</option>)}</select></label>
            <button onClick={()=>inspect("create-company")}>New company</button> <button onClick={()=>inspect("stock")}>Projects</button></>}
            <FactoryCompany projects={indexed} create={panel==="create-company"} company={panel==="company"?company:defaults} save={value=>{
              const id=panel==="company"?settings.companyId:randomUUID();
              const next={...settings,companies:{...settings.companies,[id]:value}};
              if(panel==="company")return save(next);
              changeCompany(id,next);return true;
            }}/>
          </>}
          {["stock","search","intake"].includes(panel)&&<>
            <h2>{panel==="intake"?"Choose a project":panel==="search"?"Search results":"Stock and tools"}</h2>
            <button className="ff-primary" onClick={()=>setCreatingProject(true)}>New project</button> <button onClick={()=>inspect("company")}>{company.name} · Wiki</button>
            <label className="ff-field">Floor filter<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All projects</option>{indexed.map(p=><option key={p.key} value={p.key}>{p.title}</option>)}</select></label>
            <div className="ff-list">{(panel==="stock"?indexed:visibleProjects).filter(p=>panel!=="search"||matches(p.title)).map(p=><button className="ff-list-item" key={p.key} onClick={()=>{if(panel==="stock")setFilter("all");if(panel==="intake")chat(p.key,role);else select("project",p.key)}}>
            <ProjectFavicon project={p} className="size-6"/><span>{p.title}<small>{p.workspaceRoot}</small></span></button>)}</div>
            {panel==="search"&&<>{runList(runs)}{threadList(results)}</>}
            {panel==="stock"&&<><p className="ff-muted">Newly connected repositories appear in the first company. Assign projects from their current company.</p><button onClick={()=>void router.navigate({to:"/issues",search:readIssueListPreferences()})}>Issue board</button> <button onClick={()=>void router.navigate({to:"/workflows"})}>Workflows</button></>}
          </>}
          {panel==="agents"&&<><h2>Assistants</h2>{roleNames.map(r=><section className="ff-section" key={r}><h3>{r}</h3><p>{roles[r]}</p><button onClick={()=>newChat(r)}>Start with {r}</button></section>)}
          <section className="ff-section"><h3>Registry · {company.owner||"No owner"}</h3><p>{company.skills||"No skills registered"}</p><p>{company.mcp||"No MCP servers registered"}</p><p>{company.permissions||"No policy documented"}</p><button onClick={()=>inspect("company")}>Edit registry</button></section></>}
          {panel==="queue"&&<><h2>Queue</h2><p className="ff-muted">Waiting workflows and queued agent turns</p>{runList(queuedRuns)}{threadList(queue)}</>}
          {panel==="analytics"&&<><h2>Last 24 hours</h2><p>{activity.reduce((a,b)=>a+b,0)} threads or workflows updated · {pieces.length} on the floor · {count} need attention</p>
          <p className="ff-muted">Each bar counts the latest update per item in a 30-minute window. Open a workflow to inspect its evidence.</p>
          {runList(runs.filter(r=>Date.parse(r.updatedAt)>now-86400000))}<button onClick={()=>void router.navigate({to:"/workflows"})}>Workflow history</button></>}
          {["fuel","machines","devices"].includes(panel)&&<><h2>{panel==="fuel"?"Provider quota":panel==="devices"?"Environments":"Machine load"}</h2>
            <p className="ff-muted">Metrics from {telemetry.environments.find(e=>e.environmentId===telemetry.env)?.label??"selected environment"}. Missing readings appear as —.</p>
            {panel!=="devices"&&(panel==="fuel"?telemetry.fuel:telemetry.meters).map((m,i)=><p key={i}>{m.label} · {m.value==null?"—":Math.round(m.value)+"%"}</p>)}
            {panel==="fuel"&&<p>Remaining in the first reported usage window.</p>}
            {panel==="machines"&&<p>{telemetry.host.error??(telemetry.host.data?telemetry.host.data.cpuCount+" cores":"No host data")}</p>}
            <section className="ff-section">{telemetry.environments.map(e=><p key={e.environmentId}>{e.label} · {e.connection.phase}</p>)}</section>
          </>}
          {project&&intake&&<FactoryIntake project={project} company={company} context={contextPrompt(profile,"Follow the assigned role.")} start={start} opening={opening} initialRole={role}/>}
          {project && !intake && <>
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
              <div className="ff-actions"><button className="ff-primary" onClick={()=>chat(project.key,"Planner")}>New task</button>
              <button onClick={()=>setEditing(project.key)}>Edit project</button></div>
              <section className="ff-section"><h3>Project actions</h3>
              {(["run","test"] as const).map(k=><p key={k}>{k==="run"?"Run project":"Run tests"} · <code>{profile[k]||"Not configured"}</code></p>)}
              <p className="ff-muted">Use the actions menu in a T3 thread. Import t3.json in Project actions for new repositories.</p></section>
              {runList(live.filter(r=>r.project.key===project.key))}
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
              <details className="ff-section"><summary>Architecture, goals and guardrails</summary>
              {FIELDS.filter(([key])=>key!=="run"&&key!=="test").map(([key,label])=><section key={key}><h3>{label}</h3><p>{profile[key]||"Use repository instructions."}</p></section>)}</details>
              <FactoryProfileFile project={project} empty={EMPTY_PROFILE} profile={profile} apply={value=>save({...settings,profiles:{...settings.profiles,[project.key]:value}})}/>
              {Object.keys(settings.companies).length>1&&<details className="ff-section"><summary>Move project to another company</summary>
              <p>Moves the local project profile and floor visibility. Review guidance for confidential content first. Server access stays unchanged.</p>
              {Object.entries(settings.companies).filter(([id])=>id!==settings.companyId).map(([id,c])=><button key={id} onClick={()=>{if(window.confirm("Move "+project.title+" to "+c.name+"?")&&save({...settings,assignments:{...settings.assignments,[project.key]:id}})){setFilter("all");close()}}}>Move to {c.name}</button>)}</details>}
            </>}
          </>}
          {station&&<>
            <div className="ff-eyebrow">FACTORY STATION</div><h2>{station.name}</h2>
            <button onClick={()=>newChat(station.id==="review"?"Reviewer":station.id==="build"?"Implementer":"Planner")}>New task</button>
            {station.id==="backlog"&&<><p className="ff-muted">Select Issue on a new task to import an open issue from that project.</p><button onClick={()=>void router.navigate({to:"/issues",search:readIssueListPreferences()})}>Issue board</button></>}
            {runList(live.filter(r=>r.stage===station.id))}
            {threadList(work.filter(item=>{
              const run=running.get(linkedRun(item));
              return run?needs(item)&&run.stage===station.id:stationFor(item,settings)===station.id;
            }))}
          </>}
          {panel==="attention"&&<>
            <div className="ff-eyebrow">APPROVALS</div><h2>Needs attention</h2>
            <p className="ff-muted">Review each decision in its original thread or workflow. Counts follow the project and search filters.</p>
            {hasFilters&&<button onClick={()=>{setFilter("all");search("")}}>Show all projects and requests</button>}
            {!telemetry.enabled&&<p className="ff-muted">No enabled workflow server in this selection.</p>}
            {telemetry.unavailable&&<p className="ff-alert">Workflow data incomplete</p>}
            {runList(pendingRuns)}{threadList(attention)}
          </>}
          {thread && <>
            <div className="ff-eyebrow">THREAD INSPECTOR</div><h2>{thread.title}</h2>
            <p className="ff-muted">{thread.branch ?? "No branch reported"}</p>
            {(thread.hasPendingApprovals || thread.hasPendingUserInput) && <p className="ff-alert">This thread needs your attention.</p>}
            <label className="ff-field">Factory station
              <select disabled={!!thread.workflowRun} value={stationFor(thread, settings)} onChange={(event) => {
                const stage = STATIONS.find((item) => item.id === event.target.value)?.id;
                if (stage) save({ ...settings, stages: { ...settings.stages, [threadKey(thread)]: stage } });
              }}>{STATIONS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
            </label>
            {!thread.workflowRun&&settings.stages[threadKey(thread)]&&<button onClick={()=>{const stages={...settings.stages};delete stages[threadKey(thread)];save({...settings,stages})}}>Clear assignment</button>}
            <button className="ff-primary" onClick={() => openThread(thread)}>Open T3 thread</button>
          </>}
          {error && <p role="alert" className="ff-alert">{error}</p>}
        </aside>}
      </div>
      <footer className="fx-foot">
        <div className="fx-legend"><div>{visibleProjects.map(p=><button key={p.key} onClick={()=>select("project",p.key)}><span className="ff-dot" style={{background:p.color}}/><ProjectFavicon project={p} className="size-4"/>{p.title}</button>)}</div>
        <div><span className="ff-dot" style={{background:"#ed873e"}}/>Needs you · {color==="Waiting time"?"Since update · <1h / 1–24h / >24h":color==="State"?"Blue active · Grey idle":"▨ Working now"}<button onClick={()=>inspect("stock")}><SlidersHorizontal size={13}/>Project settings</button></div></div>
        <button className="fx-chart" onClick={()=>inspect("analytics")}>Last 24 hours <span>{activity.map((v,i)=><i key={i} style={{height:1+22*v/Math.max(1,...activity)}}/>)}</span> Analytics</button>
        <div className="fx-actions"><button onClick={()=>void router.navigate({to:"/",search:{view:"threads"}})}><PanelLeft size={14}/>Threads</button>
        <button onClick={()=>{telemetry.host.refresh();tick(Date.now())}}>Refresh metrics</button></div>
      </footer>
    </main>
  );
}
