import {useState} from "react";
import type {EnvironmentProject} from "@t3tools/client-runtime/state/models";
import {workflowName,checks,roles,roleNames,riskPattern,shellQuote,type Role,type Company} from "./factoryPolicy";
import {FactoryIssues} from "./FactoryIssues";
import template from "./factory.workflow.js.template?raw";

export function FactoryIntake({project,company,context,start,opening,initialRole}:{
  project:EnvironmentProject;company:Company;context:string;start:(text:string)=>Promise<void>;opening:boolean;initialRole:Role;
}){
  const [request,setRequest]=useState("");
  const [criteria,setCriteria]=useState("");
  const [role,setRole]=useState<Role>(initialRole);
  const [release,setRelease]=useState(false);
  const [share,setShare]=useState(false);
  const [source,setSource]=useState("Chat");
  const [copied,setCopied]=useState("");
  const risk=release||riskPattern.test(request+" "+criteria);
  const instructions=[context,share?company.wiki:""].filter(Boolean).join("\n\n");
  const brief=[roles[role],source+" request\n"+request,"Acceptance criteria\n"+(criteria.trim()||"Propose measurable criteria before implementing."),risk?"High risk. Ask for a human decision before changes.":"",share?company.wiki:""].join("\n\n");
  const name=workflowName(project.id);
  const config={name,root:project.workspaceRoot,version:1,riskPattern:riskPattern.source,
    roles:Object.fromEntries(roleNames.map(r=>[r,{prompt:roles[r],model:null}])),checks,instructions,
    registry:{owner:company.owner,skills:company.skills,mcp:company.mcp,permissions:company.permissions}};
  const definition=template.replace("__FACTORY_CONFIG__",()=>JSON.stringify(config,null,2));
  const command="t3 workflow start "+name+" --input "+shellQuote(JSON.stringify({request:source+" · "+request,criteria,release}));
  async function copy(text:string,label:string){
    try{await navigator.clipboard.writeText(text);setCopied(label+" copied")}catch{setCopied("Select and copy the text below.")}
  }
  return <>
    <h2>Work intake</h2><p className="ff-muted">{project.title}</p>
    <label className="ff-field">Source<select value={source} onChange={e=>setSource(e.target.value)}>{["Chat","Issue","Specification","Incident"].map(x=><option key={x}>{x}</option>)}</select></label>
    {source==="Issue"&&!request&&<FactoryIssues project={project} triage={setRequest}/>}
    <label className="ff-field">Request<textarea rows={3} value={request} placeholder="What should change?" onChange={e=>setRequest(e.target.value)}/></label>
    <label className="ff-field">Acceptance criteria<textarea rows={3} placeholder="Given … when … then …" value={criteria} onChange={e=>setCriteria(e.target.value)}/></label>
    <label className="ff-field">Specialist<select value={role} onChange={e=>setRole(e.target.value as Role)}>{roleNames.map(r=><option key={r}>{r}</option>)}</select></label>
    <p className="ff-muted">{roles[role]}</p>
    <label><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/> Include company wiki in agent context</label>
    {risk&&<p className="ff-alert">High risk · Human review required in the workflow</p>}
    <button className="ff-primary" disabled={opening||!request.trim()||(!criteria.trim()&&role!=="Planner")} onClick={()=>void start(brief)}>Open {role} draft</button>
    <p className="ff-muted">Review the draft before sending. A draft uses one agent. Use the workflow below for independent verification.</p>
    <section className="ff-section"><h3>Orchestrated pipeline</h3>
    <p>Plan → isolated build → review → audit → CI</p>
    <p className="ff-muted">The workflow pauses when required checks are unavailable. Manual drafts do not enforce these gates.</p>
    <label><input type="checkbox" checked={release} onChange={e=>setRelease(e.target.checked)}/> Request staged delivery with approval</label>
    <details><summary>Set up and run with T3 Workflows</summary>
    <p>Set a default project model first. This snapshot includes the registry and selected context. Review and version it as {name}.ts. Install on the project's server via Workflows → Definitions. Enable Workflows in Labs. Configure trusted checks under ~/.t3/factory-hooks/{name}/ before running.</p>
    <button onClick={()=>void copy(definition,"Definition")}>Copy definition</button>
    <textarea readOnly aria-label="Workflow definition" rows={6} value={definition}/>
    <p>Run on the selected server after installation. This consumes agent quota.</p>
    <textarea readOnly aria-label="Start command" rows={4} value={command}/>
    <button disabled={!request.trim()} onClick={()=>void copy(command,"Command")}>Copy start command</button>
    <p role="status">{copied}</p></details></section>
  </>
}
