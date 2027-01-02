export const roles = {
  Planner: "Turn the request into testable acceptance criteria. Identify dependencies, architecture changes, risk and rollback steps.",
  Implementer: "Implement only the approved scope with regression tests. Follow the design system and repository conventions.",
  Reviewer: "Independently review the diff against each acceptance criterion, test coverage and cross-project contracts. Reject gaps.",
  Auditor: "Audit trust boundaries, secrets, dependency risk, migrations and rollback safety. Escalate risky changes.",
};
export type Role = keyof typeof roles;
export const roleNames = Object.keys(roles) as Role[];
export const checks = ["unit","integration","security","secrets","dependencies","contracts","browser"];
export const defaultWiki = "# Company goals\n\n# Architecture decisions\n\n# Incidents and lessons\n\n# Guardrails\n";
export type Company = {name:string;wiki:string;owner:string;skills:string;mcp:string;permissions:string};
export const defaults: Company = {name:"Company",wiki:defaultWiki,owner:"",skills:"",mcp:"",permissions:""};
export const riskPattern = /architect|auth|secret|migration|payment|production|deploy|billing|security|infra|arquitetura|pagamento|produção|permiss|seguran|migraç|credencial|privilege|terraform|dockerfile|workflows|guardrails|factory[.]json|t3[.]json|schema[.]|[.]env|agents[.]md/i;

export function shellQuote(value:string) {
  return "'"+value.replaceAll("'","'\\''")+"'";
}
export function stageOf(step:string):"plan"|"review"|"release"|"build"|"qa" {
  if (/^(planner|plan|scope|base)$/i.test(step)) return "plan";
  if (/review|audit|diff|findings/i.test(step)) return "review";
  if (/deploy|production|stage|smoke|telemetry|rollback|incident|postmortem/i.test(step)) return "release";
  if (/implement/i.test(step)) return "build";
  return "qa";
}
export function workflowName(id:string) {
  return "factory-"+id.replace(/[^a-zA-Z0-9-]/gu,c=>"_"+c.codePointAt(0)!.toString(16)+"_");
}
export function belongsTo(assignments:Record<string,string>, key:string, companyId:string) {
  return (assignments[key]??"default")===companyId;
}
export function readFields<T extends Record<string,string>>(value:unknown, fields:T):T {
  if (!value || typeof value!=="object") throw new Error("Expected a JSON object");
  const result = {...fields};
  for (const key of Object.keys(fields)) {
    const text = Reflect.get(value,key);
    if (text===undefined) continue;
    if (typeof text!=="string" || text.length>64000) throw new Error("Invalid "+key);
    Object.assign(result,{[key]:text});
  }
  return result;
}
