import {
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import { AppShell } from "./AppShell.tsx";
import { DecisionRoomPage } from "./features/decision-room/DecisionRoomPage.tsx";
import { InitiativeListPage } from "./features/decision-room/InitiativeListPage.tsx";
import { LedgerPage } from "./features/ledger/LedgerPage.tsx";
import { SignalsPage } from "./features/signals/SignalsPage.tsx";
import { OrgOntologyPage } from "./features/org-ontology/OrgOntologyPage.tsx";
import { WorldOntologyPage } from "./features/world-ontology/WorldOntologyPage.tsx";

const rootRoute = createRootRoute({ component: AppShell });

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/signals" });
  },
});

const signalsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/signals",
  // The initiative chosen on the screen lives in the URL.
  validateSearch: (search: Record<string, unknown>): { initiative?: string | undefined } => {
    const initiative = search["initiative"];
    return typeof initiative === "string" && initiative !== "" ? { initiative } : {};
  },
  component: function Signals() {
    const { initiative } = signalsRoute.useSearch();
    const navigate = useNavigate();
    return (
      <SignalsPage
        selectedInitiativeId={initiative}
        onSelectInitiative={(id) => void navigate({ to: "/signals", search: { initiative: id } })}
      />
    );
  },
});

const decisionRoomRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/decision-room",
  component: InitiativeListPage,
});

// The Decision room for one initiative.
const decisionRoomInitiativeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/decision-room/$initiativeId",
  component: function DecisionRoom() {
    const { initiativeId } = decisionRoomInitiativeRoute.useParams();
    // A new initiative starts with nothing picked.
    return <DecisionRoomPage key={initiativeId} initiativeId={initiativeId} />;
  },
});

const ledgerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/ledger",
  component: LedgerPage,
});

const orgOntologyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/org-ontology",
  // The object to select on arrival, e.g. from a branch's references.
  validateSearch: (search: Record<string, unknown>): { object?: string | undefined } => {
    const object = search["object"];
    return typeof object === "string" && object !== "" ? { object } : {};
  },
  component: function OrgOntology() {
    const { object } = orgOntologyRoute.useSearch();
    return <OrgOntologyPage key={object} initialObjectId={object} />;
  },
});

const worldOntologyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/world-ontology",
  // The model to open on arrival, e.g. from a branch's references.
  validateSearch: (search: Record<string, unknown>): { model?: string | undefined } => {
    const model = search["model"];
    return typeof model === "string" && model !== "" ? { model } : {};
  },
  component: function WorldOntology() {
    const { model } = worldOntologyRoute.useSearch();
    return <WorldOntologyPage key={model} initialModelId={model} />;
  },
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  signalsRoute,
  decisionRoomRoute,
  decisionRoomInitiativeRoute,
  ledgerRoute,
  orgOntologyRoute,
  worldOntologyRoute,
]);

export const createAppRouter = (history?: RouterHistory) =>
  createRouter(history ? { routeTree, history } : { routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
