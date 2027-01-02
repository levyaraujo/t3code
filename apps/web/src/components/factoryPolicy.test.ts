import {describe,expect,it} from "vite-plus/test";
import {belongsTo,readFields,riskPattern,shellQuote,stageOf,workflowName} from "./factoryPolicy";

describe("factory boundaries",()=>{
  it("keeps two projects in one company and a same-id project on another server separate",()=>{
    const assignments={'["external","one"]':"second"};
    expect(belongsTo(assignments,'["local","one"]',"default")).toBe(true);
    expect(belongsTo(assignments,'["local","two"]',"default")).toBe(true);
    expect(belongsTo(assignments,'["external","one"]',"default")).toBe(false);
    expect(belongsTo(assignments,'["external","one"]',"second")).toBe(true);
  });
  it("accepts only known text fields from a repository",()=>{
    const input={goals:"First",permissions:"admin",scripts:["run"]};
    expect(readFields(input,{goals:"",test:""})).toEqual({goals:"First",test:""});
    expect(()=>readFields({goals:{}},{goals:""})).toThrow();
  });
  it("routes workflow decisions to the right station",()=>{
    expect(["Planner","Implementer","Auditor","unit","diff-review","base-before-deploy","incident"].map(stageOf)).toEqual(["plan","build","review","qa","review","release","release"]);
  });
  it("flags sensitive work in requests and file names",()=>{
    for(const value of ["Rever pagamento","migrations/001.sql","src/auth.ts","mudar arquitetura","AGENTS.md",".github/workflows/ci.yml"])expect(riskPattern.test(value)).toBe(true);
    expect(riskPattern.test("Change empty state text")).toBe(false);
  });
  it("quotes POSIX shell arguments and keeps workflow names distinct",()=>{
    expect(shellQuote("a'b")).toBe("'a'\\''b'");
    expect(workflowName("../a/b")).not.toContain("/");
    expect(workflowName("a/b")).not.toEqual(workflowName("ab"));
  });
});
