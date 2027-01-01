import { createFileRoute } from "@tanstack/react-router";

import { FactoryFloor } from "../components/FactoryFloor";

export const Route = createFileRoute("/_chat/factory")({
  validateSearch: (raw: Record<string, unknown>): { view?: "project" | "station" | "thread" | undefined; item?: string | undefined } => ({
    view: raw.view === "project" || raw.view === "station" || raw.view === "thread" ? raw.view : undefined,
    item: typeof raw.item === "string" && raw.item.length <= 512 ? raw.item : undefined,
  }),
  component: FactoryFloor,
});
