import {useState} from "react";
import type { EnvironmentProject } from "@t3tools/client-runtime/state/models";
import {useEnvironmentQuery} from "../state/query";
import {projectEnvironment} from "../state/projects";
import {defaults,readFields,type Company} from "./factoryPolicy";

export function FactoryCompany({company,save,create,projects}:{projects:(EnvironmentProject&{key:string})[];company:Company;save:(value:Company)=>boolean;create:boolean}){
  const [draft,set]=useState(company);
  const [status,message]=useState("");
  const [source,edit]=useState("");
  const [repo,choose]=useState("");
  const chosen=projects.find(p=>p.key===repo);
  const file=useEnvironmentQuery(chosen?projectEnvironment.readFile({environmentId:chosen.environmentId,input:{cwd:chosen.workspaceRoot,relativePath:"company.json",allowMissing:true}}):null);
  const loaded=file.data;
  function loadDraft(){
    try{
      const value=JSON.parse(source);
      if(value?.version!==1||!value.name?.trim()||typeof value.wiki!=="string")throw new Error();
      set(readFields(value,defaults));
      message("Review the draft before saving.");
    }catch{message("Invalid company.json")}
  }
  return <><h2>{create?"New company":"Company wiki"}</h2>
    <p className="ff-muted">Agents receive wiki content only when you include it. The registry is part of exported workflows. This workspace is local to this device. Use a separate T3 server for confidential teams.</p>
    {([["name","Company name"],["wiki","Goals, technical decisions and incident lessons · Markdown"],["owner","Registry owner"],["skills","Approved skills · name, version and owner"],["mcp","MCP servers · name, owner and scope"],["permissions","Access policy · roles, allowed tools and secret references"]] as const).map(([key,label])=>
      <label key={key} className="ff-field">{label}
      <textarea rows={key==="wiki"?10:key==="name"||key==="owner"?1:3} maxLength={64000} value={draft[key]} onChange={e=>{set({...draft,[key]:e.target.value});message("")}}/></label>)}
    <p className="ff-muted">Inventory only. Enforce permissions on the server and provider. Never enter credentials.</p>
    <button disabled={!draft.name.trim()} className="ff-primary" onClick={()=>{if(save({...draft,name:draft.name.trim()}))message("Saved on this device")}}>{create?"Create company":"Save company"}</button>
    <details className="ff-section"><summary>Version company.json in a private repository</summary>
    <p>Copy this snapshot for review or paste a version from your team. Loading a draft does not save it.</p>
    <textarea aria-label="Company snapshot" readOnly rows={5} value={JSON.stringify({version:1,...draft},null,2)}/>
    {!create&&<><label className="ff-field">Read company.json from a project<select value={repo} onChange={e=>choose(e.target.value)}>
    <option value="">Select repository</option>{projects.map(p=><option key={p.key} value={p.key}>{p.title}</option>)}</select></label>
    {chosen&&<>{file.error&&<p role="alert">{file.error}</p>}{loaded?.exists===false&&<p>No company.json in this checkout.</p>}
    <button disabled={!loaded||!!loaded.truncated||!!loaded.readOnly||loaded.exists===false||file.isPending||!!file.error} onClick={()=>edit(loaded?.contents??"")}>Preview repository snapshot</button></>}</>}
    <textarea aria-label="Import company snapshot" placeholder="Paste company.json" value={source} onChange={e=>edit(e.target.value)}/>
    <button disabled={!source.trim()} onClick={loadDraft}>Load draft</button></details>
    <p role="status">{status}</p></>
}
