import { createFileRoute, notFound } from "@tanstack/react-router";

export const Route = createFileRoute("/together")({
  beforeLoad: () => { throw notFound(); },
});
