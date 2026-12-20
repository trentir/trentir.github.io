import { publicDocumentResponse } from "./lib/discovery";
import thirdPartyNotices from "../THIRD_PARTY_NOTICES.md?raw";
import { validLocale } from "./lib/i18n";
import handler from "@tanstack/react-start/server-entry";

// Existing Cloudflare deployments still reference the Durable Object class.
export { DuoRoom } from "./duo-room";

export default {
  async fetch(request: Request) {
    const url = new URL(request.url);
    if (/^\/(?:[^/]+\/)?together\/?$/.test(url.pathname) || url.pathname.startsWith("/card/")) {
      return new Response("Not found", { status: 404 });
    }
    if (url.pathname.startsWith("/api/")) {
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    const document = await publicDocumentResponse(request, thirdPartyNotices);
    if (document) return document;
    if (validLocale(url.pathname.replace(/^\//, "").replace(/\/$/, ""))) {
      return Response.redirect(new URL("/", url), 302);
    }
    const response = await handler.fetch(request);
    const headers = new Headers(response.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    if (url.pathname !== "/") headers.set("X-Frame-Options", "DENY");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
