import {useAtomValue} from "@effect/atom-react";
import type {EnvironmentProject} from "@t3tools/client-runtime/state/models";
import {useEnvironments,useEnvironmentProviders,usePrimaryEnvironmentId} from "../state/environments";
import {useEnvironmentQuery} from "../state/query";
import {serverEnvironment} from "../state/server";
import {useWorkflowEnvironmentIds} from "./workflows/useWorkflowEnvironmentIds";
import {stageOf,workflowName} from "./factoryPolicy";

export function useFactoryTelemetry(projects:(EnvironmentProject & {key:string;color:string})[]) {
  const primary = usePrimaryEnvironmentId();
  const env = (projects.find(p=>p.environmentId===primary)??projects[0])?.environmentId??null;
  const providers = useEnvironmentProviders();
  const {environments} = useEnvironments();
  const host = useEnvironmentQuery(env?serverEnvironment.liveHostResources({environmentId:env,input:{}}):null);
  const data = host.data;
  const meters = [
    {label:"Memory",value:data?.totalMemoryBytes?100*(1-data.availableMemoryBytes/data.totalMemoryBytes):null},
    {label:"Processor",value:data?.cpuUtilization!=null?100*data.cpuUtilization:null},
    {label:"Disk",value:data?.diskTotalBytes&&data.diskFreeBytes!=null?100*(1-data.diskFreeBytes/data.diskTotalBytes):null}
  ];
  const fuel = (env?providers.get(env)??[]:[]).map(provider=>{
    const used=provider.usageLimits?.windows[0]?.usedPercent;
    return {label:provider.displayName??provider.driver,value:used==null?null:Math.max(0,100-used)};
  });
  const ids = useWorkflowEnvironmentIds().filter(id=>projects.some(p=>p.environmentId===id));
  const live = useAtomValue(serverEnvironment.workflowsLiveAcross(JSON.stringify(ids)));
  const runs = live.flatMap(({environmentId,result})=>{
    if(result._tag!=="Success")return [];
    const snapshot=result.value;
    return snapshot.runs.flatMap(run=>{
      const project=projects.find(p=>p.environmentId===environmentId&&workflowName(p.id)===run.workflow);
      if(!project)return [];
      const pending=run.status==="paused"||snapshot.questions.some(q=>q.runId===run.runId);
      return [{...run,environmentId,project,pending,stage:stageOf(run.progress?.step?.name??"plan"),key:JSON.stringify([environmentId,run.runId])}];
    });
  });
  return {runs,meters,fuel,host,env,environments:environments.filter(e=>projects.some(p=>p.environmentId===e.environmentId)),unavailable:live.some(row=>row.result._tag!=="Success"||!!row.result.value.unlisted),enabled:ids.length>0};
}
