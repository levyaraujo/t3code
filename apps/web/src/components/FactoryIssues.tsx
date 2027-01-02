import type {EnvironmentProject} from "@t3tools/client-runtime/state/models";
import {useIssueList} from "../state/issues";

export function FactoryIssues({project,triage}:{project:EnvironmentProject;triage:(request:string)=>void}){
  const read=useIssueList([{environmentId:project.environmentId,input:{projectId:project.id,state:"open",limit:20}}]);
  const list=read.answers.find(([id])=>id===project.environmentId)?.[1];
  const entries=list?.entries.filter(entry=>entry.projectId===project.id)??[];
  return <div className="ff-list">
    <p className="ff-muted">Select an open issue from {project.title} to draft criteria. Confirm the scope before sending to a provider.</p>
    {read.error&&<p className="ff-alert">{read.error}</p>}
    {list?.errors.map(error=><p className="ff-alert" key={error.projectId}>{error.projectTitle} · tracker unavailable</p>)}
    {read.isPending?<p>Reading issues…</p>:!entries.length&&<p>No open issues loaded</p>}
    {entries.slice(0,20).map(entry=><button type="button" className="ff-list-item" key={entry.url} onClick={()=>triage(entry.displayKey+" "+entry.title+"\n"+entry.url)}>{entry.displayKey} · {entry.title}</button>)}
    <button disabled={read.isPending} onClick={read.refresh}>Refresh issues</button>
  </div>
}
