import type { RouteHandler } from "@hono/zod-openapi";
import { createDatabase, type Bindings } from "../env.ts";
import type { listSignalsRoute } from "../routes.ts";
import { listSignals } from "./queries.ts";

export const listSignalsHandler: RouteHandler<
  typeof listSignalsRoute,
  { Bindings: Bindings }
> = async (c) =>
  c.json(
    { signals: await listSignals(createDatabase(c.env.DB), c.req.valid("query").locale) },
    200,
  );
