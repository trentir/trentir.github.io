import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";
import { ensureLocale } from "./lib/i18n";

// Match the Russian catalog used by the server before hydrating the page.
void ensureLocale("ru").catch(() => {}).finally(() => {
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <StartClient />
      </StrictMode>,
    );
  });
});
