import { createFileRoute, notFound } from "@tanstack/react-router";

export const Route = createFileRoute("/$locale_/together")({
  beforeLoad: () => { throw notFound(); },
});
