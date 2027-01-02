import {useState} from "react";
import type {EnvironmentProject} from "@t3tools/client-runtime/state/models";
import {useEnvironmentQuery} from "../state/query";
import {projectEnvironment} from "../state/projects";
import type {FactoryProfile} from "./FactoryProjectEditor";
import {readFields} from "./factoryPolicy";

export function FactoryProfileFile({project,profile,empty,apply}:{project:EnvironmentProject;profile:FactoryProfile;empty:FactoryProfile;apply:(value:FactoryProfile)=>void}){
  const file=useEnvironmentQuery(projectEnvironment.readFile({environmentId:project.environmentId,input:{cwd:project.workspaceRoot,relativePath:"factory.json",allowMissing:true}}));
  const [show,setShow]=useState(false);
  const data=file.data;
  let imported:FactoryProfile|null=null;
  if(data&&!file.error&&!file.isPending&&!data.truncated&&!data.readOnly&&data.exists!==false){
    try{
      const value=JSON.parse(data.contents);
      if(value?.version===1 && typeof value.goals==="string"&&typeof value.architecture==="string")imported=readFields(value,empty);
    }catch{ /* Ignore malformed or unrelated JSON. */ }
  }
  const snapshot=imported;
  return <details className="ff-section"><summary>Repository · factory.json</summary>
    <p>{file.error??(file.isPending?"Reading repository…":data?.exists===false?"No factory.json yet.":!snapshot?"Cannot import this file.":JSON.stringify(snapshot)===JSON.stringify(profile)?"Matches local guidance.":"Repository guidance differs. Review before importing.")}</p>
    {snapshot&&<><button onClick={()=>setShow(!show)}>Review repository file</button>
    {show&&<><textarea aria-label="Repository factory.json" readOnly rows={10} value={data?.contents}/><button onClick={()=>apply(snapshot)}>Use this guidance locally</button><p>Commands are guidance only. Import actions separately after review.</p></>}</>}
    <p>Local snapshot for Git review. Merge with existing configuration before committing.</p>
    <textarea aria-label="Export factory.json" readOnly rows={6} value={JSON.stringify({version:1,name:project.title,...profile},null,2)}/>
    <button onClick={file.refresh}>Reload file</button></details>
}
