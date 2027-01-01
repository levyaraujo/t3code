import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { threadRuntimeIsActive, type EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ActivityIcon, AlertCircleIcon, FactoryIcon, FolderIcon } from "lucide-react";

import { useProjects, useVisibleThreadShells } from "../../state/entities";
import { buildThreadRouteParams } from "../../threadRoutes";
import { ProjectFavicon } from "../ProjectFavicon";
import {
  SidebarContent,
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebarMobile,
} from "../ui/sidebar";

function projectKey(environmentId: string, projectId: string) {
  return JSON.stringify([environmentId, projectId]);
}

function needsAttention(thread: EnvironmentThreadShell) {
  return thread.hasPendingApprovals || thread.hasPendingUserInput;
}

export function FactorySidebar() {
  const navigate = useNavigate();
  const { view, item } = useSearch({ from: "/_chat/factory" });
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const projects = useProjects().filter((project) => !project.archivedAt && !project.isScratch);
  const projectKeys = new Set(projects.map((project) => projectKey(project.environmentId, project.id)));
  const threads = useVisibleThreadShells().filter((thread) =>
    !thread.archivedAt && projectKeys.has(projectKey(thread.environmentId, thread.projectId)),
  );
  const attention = threads.filter(needsAttention);
  const active = threads.filter((thread) => threadRuntimeIsActive(thread.runtime));
  const activeWithoutAttention = active.filter((thread) => !needsAttention(thread));
  const closeMobile = () => { if (isMobile) setOpenMobile(false); };
  const openProject = (key: string) => {
    closeMobile();
    void navigate({ to: "/factory", search: { view: "project", item: key }, replace: true });
  };
  const openThread = (thread: EnvironmentThreadShell) => {
    closeMobile();
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
    });
  };
  const projectName = (thread: EnvironmentThreadShell) =>
    projects.find((project) => projectKey(project.environmentId, project.id) ===
      projectKey(thread.environmentId, thread.projectId))?.title ?? "Project";
  const threadRows = (items: ReadonlyArray<EnvironmentThreadShell>) => items.map((thread) => (
    <SidebarMenuItem key={JSON.stringify([thread.environmentId, thread.id])}>
      <SidebarMenuButton onClick={() => openThread(thread)} className="h-auto min-h-8 py-1.5">
        <span className="flex min-w-0 flex-col items-start">
          <span className="max-w-full truncate text-sm">{thread.title}</span>
          <span className="max-w-full truncate text-xs text-muted-foreground">{projectName(thread)}</span>
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  ));

  return (
    <SidebarContent className="min-h-0 overflow-x-hidden">
      <SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton isActive={!view} onClick={() => {
              closeMobile();
              void navigate({ to: "/factory", search: { view: undefined, item: undefined }, replace: true });
            }}>
              <FactoryIcon /><span>Factory overview</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
      <SidebarGroup>
        <div className="px-2 pb-2 text-xs font-semibold text-muted-foreground">Operations</div>
        <div className="flex flex-wrap gap-1.5 px-2 text-xs">
          <span className="rounded-md bg-sidebar-accent px-2 py-1">Projects {projects.length}</span>
          <span className="rounded-md bg-sidebar-accent px-2 py-1">Active {active.length}</span>
          <span className="rounded-md bg-sidebar-accent px-2 py-1">Pending {attention.length}</span>
        </div>
      </SidebarGroup>
      <SidebarGroup>
        <div className="px-2 pb-1 text-xs font-semibold text-muted-foreground">Projects</div>
        <SidebarMenu>
          {projects.length === 0 && <li className="px-2 py-1 text-xs text-muted-foreground">No projects yet</li>}
          {projects.map((project) => {
            const key = projectKey(project.environmentId, project.id);
            const count = active.filter((thread) => projectKey(thread.environmentId, thread.projectId) === key).length;
            return (
              <SidebarMenuItem key={key}>
                <SidebarMenuButton isActive={view === "project" && item === key} onClick={() => openProject(key)}>
                  <ProjectFavicon project={project} className="size-4 shrink-0" fallbackIcon={FolderIcon} />
                  <span className="min-w-0 flex-1 truncate">{project.title}</span>
                  {count > 0 && <span className="text-xs text-muted-foreground" aria-label={count + " active threads"}>{count}</span>}
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroup>
      <SidebarGroup>
        <div className="flex items-center gap-1.5 px-2 pb-1 text-xs font-semibold text-muted-foreground">
          <AlertCircleIcon className="size-3.5" /> Needs attention
        </div>
        <SidebarMenu>
          {attention.length ? threadRows(attention) : <li className="px-2 py-1 text-xs text-muted-foreground">No pending requests</li>}
        </SidebarMenu>
      </SidebarGroup>
      <SidebarGroup>
        <div className="flex items-center gap-1.5 px-2 pb-1 text-xs font-semibold text-muted-foreground">
          <ActivityIcon className="size-3.5" /> Active work
        </div>
        <SidebarMenu>
          {activeWithoutAttention.length ? threadRows(activeWithoutAttention) : <li className="px-2 py-1 text-xs text-muted-foreground">No other active threads</li>}
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  );
}
