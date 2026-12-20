import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { validLocale } from "../lib/i18n";

export const Route = createFileRoute("/$locale")({
  beforeLoad: ({ params }) => {
    if (!validLocale(params.locale)) throw notFound();
    throw redirect({ to: "/", statusCode: 302 });
  },
});
