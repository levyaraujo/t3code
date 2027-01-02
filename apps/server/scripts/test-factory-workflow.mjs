// Run in a dedicated Node process. No provider, remote repository or release system is contacted.
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Option from "effect/Option";
import {roles,checks,riskPattern} from "../../web/src/components/factoryPolicy.ts";

const home=mkdtempSync(tmpdir()+"/t3-fixture-");
process.env.HOME=home;
process.env.GIT_CONFIG_NOSYSTEM="1";
process.env.GIT_CONFIG_GLOBAL="/dev/null";
for(const key of ["GIT_DIR","GIT_WORK_TREE","GIT_INDEX_FILE","GIT_COMMON_DIR","GIT_OBJECT_DIRECTORY"]) delete process.env[key];
try {
  const root=home+"/test";
  mkdirSync(root);
  const git=(...args)=>execFileSync("git",args,{cwd:root,encoding:"utf8"}).trim();
  git("init","-q","-b","main");
  git("config","user.email","tester@example.invalid");
  git("config","user.name","Test");
  git("commit","--allow-empty","-qm","base");
  const base=git("rev-parse","HEAD");
  git("switch","-qc","change");
  writeFileSync(root+"/demo.txt","demo\n");
  git("add","demo.txt");
  git("commit","-qm","change");
  const sha=git("rev-parse","HEAD");
  git("switch","-q","main");

  const hooks=home+"/.t3/factory-hooks/factory-demo";
  mkdirSync(hooks,{recursive:true});
  const hook=(name,resp)=>writeFileSync(hooks+"/"+name,'#!/bin/sh\n[ "$3" = "'+sha+'" ] || exit 1\necho '+resp+'\n',{mode:0o755});
  for(const key of [...checks,"build","stage","smoke","deploy","telemetry","rollback"]) hook(key,key==="smoke"?"healthy":key);

  let events,hold,review,criteria,body;
  const T3={
    workflow:(name,opts,fn)=>{body=fn;return {}},
    title:()=>Effect.void,
    step:(name,_,code)=>{events.push(name);return code},
    agent:(name,opts)=>{
      events.push(name);
      assert.equal(opts.runtimeMode,"approval-required");
      assert.equal(opts.workspace.baseRef,["Planner","Implementer"].includes(name)?base:sha);
      return Effect.succeed({value:name==="Planner"?{criteria,plan:"edit copy",highRisk:false}:name==="Implementer"?{sha}:{pass:review,highRisk:false,findings:""}});
    },
    ask:name=>{events.push(name);return Effect.succeed(Option.some({choice:name===hold?"Hold":"Approve"}))},
    stop:msg=>Effect.fail(msg)
  };
  Object.assign(globalThis,{Effect,Schema,Option,T3});
  const config={name:"factory-demo",roles:Object.fromEntries(Object.entries(roles).map(([r,prompt])=>[r,{prompt}])),root,instructions:"test",checks,version:1,riskPattern:riskPattern.source};
  const template=readFileSync(new URL("../../web/src/components/factory.workflow.js.template",import.meta.url),"utf8");
  writeFileSync(home+"/flow.mjs",template.replace("__FACTORY_CONFIG__",()=>JSON.stringify(config)));
  await import(pathToFileURL(home+"/flow.mjs").href);
  const go=async(request,release=false,deny="",pass=true,accept="text is visible")=>{
    events=[];
    hold=deny;
    review=pass;
    criteria=accept;
    return Effect.runPromise(body({request,criteria:"",release}));
  };
  assert.equal((await go("edit text")).sha,sha);
  assert(!events.includes("deploy"));
  await assert.rejects(go("pagamento",false,"scope"));
  assert(!events.includes("Implementer"));
  await assert.rejects(go("auth",false,"diff-review"));
  assert(!events.includes("unit"));
  await assert.rejects(go("copy",false,"",false));
  assert(!events.includes("build"));
  await assert.rejects(go("copy",false,"",true,""));
  assert(!events.includes("Implementer"));
  await assert.rejects(go("copy",true,"production"));
  assert(!events.includes("deploy"));
  assert.equal((await go("copy",true)).rollback,"rollback");
  hook("smoke","unhealthy");
  await assert.rejects(go("copy",true));
  assert(!events.includes("production"));
  rmSync(hooks+"/secrets");
  await assert.rejects(go("copy",true));
  assert(!events.includes("stage"));
  console.log("9 workflow scenarios passed with local Git, Effect, simulated T3 and hooks");
} finally {
  rmSync(home,{recursive:true,force:true});
}
