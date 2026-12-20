import { createFileRoute } from "@tanstack/react-router";
import { GamePage, gamePageHead } from "../components/GamePage";
import { ensureLocale } from "../lib/i18n";

export const Route = createFileRoute("/")({
  beforeLoad: () => ensureLocale("ru"),
  head: gamePageHead,
  component: GamePage,
});
