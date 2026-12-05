import { defineConfig } from "blume";
import { openapi } from "blume/reference";

// Developer docs for people who bring their own coding agent as the factory
// (ADR 0038). Static output only: the request-time features of Blume (the
// assistant and its own MCP server) stay off.
export default defineConfig({
  title: "Last Blackhole Developer Docs",
  content: { root: "content" },
  i18n: {
    defaultLocale: "ja",
    // Japanese is written first and stays at the root. English mirrors it
    // under content/en/ and is served at /en/ (ADR 0051).
    // The labels are the two buttons of the language switcher, in this order
    // (theme.css).
    locales: [
      { code: "en", label: "En" },
      { code: "ja", label: "Ja" },
    ],
    // A page that has no English yet must fail the build instead of showing
    // Japanese at an English URL.
    fallbackLocale: null,
    // Opens the home page in the reader's browser language.
    routeByBrowserLanguage: true,
  },
  navigation: {
    tabs: [{ label: "REST API", path: "/reference" }],
  },
  reference: [
    // The spec is generated from apps/api/src/routes.ts (ADR 0044). The
    // playground is off: it would send real requests to an API that has no
    // authentication yet.
    openapi({ spec: "../api/openapi.json", playground: false }),
  ],
});
