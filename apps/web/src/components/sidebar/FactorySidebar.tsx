import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import {
  threadRuntimeIsActive,
  type EnvironmentThreadShell,
} from "@t3tools/client-runtime/state/models";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ActivityIcon, AlertCircleIcon, FactoryIcon, FolderIcon } from "lucide-react";
import { useState } from "react";

import { projectKey, useFactoryWorkspace } from "../factorySettings";
import { useVisibleThreadShells } from "../../state/entities";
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

function needsAttention(thread: EnvironmentThreadShell) {
  return (
    thread.hasPendingApprovals || thread.hasPendingUserInput || thread.hasActionableProposedPlan
  );
}

export function FactorySidebar() {
  const navigate = useNavigate();
  const { view, item } = useSearch({ from: "/_chat/factory" });
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const [showAttention, setShowAttention] = useState(false);
  const [showActive, setShowActive] = useState(false);
  const { projects, company } = useFactoryWorkspace();
  const projectKeys = new Set(
    projects.map((project) => projectKey(project.environmentId, project.id)),
  );
  const threads = useVisibleThreadShells().filter(
    (thread) =>
      !thread.archivedAt && projectKeys.has(projectKey(thread.environmentId, thread.projectId)),
  );
  const attention = threads.filter(needsAttention);
  const active = threads.filter(
    (thread) => thread.remoteWorking || threadRuntimeIsActive(thread.runtime),
  );
  const activeWithoutAttention = active.filter((thread) => !needsAttention(thread));
  const closeMobile = () => {
    if (isMobile) setOpenMobile(false);
  };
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
    projects.find(
      (project) =>
        projectKey(project.environmentId, project.id) ===
        projectKey(thread.environmentId, thread.projectId),
    )?.title ?? "Project";
  const threadRows = (items: ReadonlyArray<EnvironmentThreadShell>) =>
    items.map((thread) => (
      <SidebarMenuItem key={JSON.stringify([thread.environmentId, thread.id])}>
        <SidebarMenuButton onClick={() => openThread(thread)} className="h-auto min-h-8 py-1.5">
          <span className="flex min-w-0 flex-col items-start">
            <span className="max-w-full truncate text-sm">{thread.title}</span>
            <span className="max-w-full truncate text-xs text-muted-foreground">
              {projectName(thread)}
            </span>
          </span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    ));

  return (
    <SidebarContent className="min-h-0 overflow-x-hidden">
      <SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={!view}
              onClick={() => {
                closeMobile();
                void navigate({
                  to: "/factory",
                  search: { view: undefined, item: undefined },
                  replace: true,
                });
              }}
            >
              <FactoryIcon />
              <span>Factory Floor</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
      <SidebarGroup>
        <div
          className="px-2 pb-2 truncate text-xs font-semibold text-muted-foreground"
          title={company.name}
        >
          {company.name} · Threads
        </div>
        <div className="flex flex-wrap gap-1.5 px-2 text-xs">
          <span className="rounded-md bg-sidebar-accent px-2 py-1">Projects {projects.length}</span>
          <span className="rounded-md bg-sidebar-accent px-2 py-1">Active {active.length}</span>
          <span className="rounded-md bg-sidebar-accent px-2 py-1">Pending {attention.length}</span>
        </div>
      </SidebarGroup>
      <SidebarGroup>
        <div className="px-2 pb-1 text-xs font-semibold text-muted-foreground">Projects</div>
        <SidebarMenu>
          {projects.length === 0 && (
            <li className="px-2 py-1 text-xs text-muted-foreground">No projects yet</li>
          )}
          {projects.map((project) => {
            const key = projectKey(project.environmentId, project.id);
            const count = active.filter(
              (thread) => projectKey(thread.environmentId, thread.projectId) === key,
            ).length;
            return (
              <SidebarMenuItem key={key}>
                <SidebarMenuButton
                  isActive={view === "project" && item === key}
                  onClick={() => openProject(key)}
                >
                  <ProjectFavicon
                    project={project}
                    className="size-4 shrink-0"
                    fallbackIcon={FolderIcon}
                  />
                  <span className="min-w-0 flex-1 truncate">{project.title}</span>
                  {count > 0 && (
                    <span
                      className="text-xs text-muted-foreground"
                      aria-label={count + " active threads"}
                    >
                      {count}
                    </span>
                  )}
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
          {attention.length ? (
            threadRows(showAttention ? attention : attention.slice(0, 5))
          ) : (
            <li className="px-2 py-1 text-xs text-muted-foreground">No pending requests</li>
          )}
        </SidebarMenu>
        {attention.length > 5 && (
          <button
            className="px-2 py-1 text-left text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setShowAttention(!showAttention)}
          >
            {showAttention ? "Show less" : "Show more"}
          </button>
        )}
      </SidebarGroup>
      <SidebarGroup>
        <div className="flex items-center gap-1.5 px-2 pb-1 text-xs font-semibold text-muted-foreground">
          <ActivityIcon className="size-3.5" /> Active work
        </div>
        <SidebarMenu>
          {activeWithoutAttention.length ? (
            threadRows(showActive ? activeWithoutAttention : activeWithoutAttention.slice(0, 5))
          ) : (
            <li className="px-2 py-1 text-xs text-muted-foreground">No other active threads</li>
          )}
        </SidebarMenu>
        {activeWithoutAttention.length > 5 && (
          <button
            className="px-2 py-1 text-left text-xs text-muted-foreground hover:text-foreground"
            onClick={() => setShowActive(!showActive)}
          >
            {showActive ? "Show less" : "Show more"}
          </button>
        )}
      </SidebarGroup>
    </SidebarContent>
  );
}
