import { createFileRoute } from "@tanstack/react-router";

import { FactoryFloor } from "../components/FactoryFloor";

export const Route = createFileRoute("/_chat/factory")({
  component: FactoryFloor,
});
