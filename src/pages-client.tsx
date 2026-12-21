import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { GamePage } from "./components/GamePage";
import { ensureLocale } from "./lib/i18n";
import "./styles.css";
import "./identity.css";

async function start() {
  await ensureLocale("ru");
  createRoot(document.getElementById("app")!).render(
    <StrictMode><GamePage /></StrictMode>,
  );
}

void start();
