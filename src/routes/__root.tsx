import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import styles from "../styles.css?url";
import identity from "../identity.css?url";
export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#172d43" },
    ],
    links: [
      { rel: "stylesheet", href: styles },
      { rel: "stylesheet", href: identity },
      { rel: "manifest", href: "/manifest.webmanifest?v=languagochi" },
    ],
  }),
  component: Root,
  notFoundComponent: () => (
    <main className="missing">
      <h1>404</h1>
      <a href="/">Languagochi</a>
    </main>
  ),
});
function Root() {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.dataset.theme=localStorage.getItem('1in8bn-theme')||'light'}catch(e){}",
          }}
        />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
