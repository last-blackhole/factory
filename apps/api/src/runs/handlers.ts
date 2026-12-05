import type { RouteHandler } from "@hono/zod-openapi";
import { type Bindings, createDatabase } from "../env.ts";
import type { launchFactoryRunRoute } from "../routes.ts";
import { routineFirer } from "./fire.ts";
import { launchRun } from "./launch.ts";

export const launchFactoryRunHandler: RouteHandler<
  typeof launchFactoryRunRoute,
  { Bindings: Bindings }
> = async (c) => {
  const result = await launchRun(
    createDatabase(c.env.DB),
    c.req.valid("param").id,
    routineFirer(c.env),
    new Date(),
  );
  if (result.ok) return c.json({ run: result.run }, 201);
  switch (result.error) {
    case "initiative_not_found":
      return c.json({ error: result.error }, 404);
    case "not_launchable":
    case "run_in_progress":
      return c.json({ error: result.error }, 409);
    case "fire_failed":
      return c.json({ error: result.error }, 502);
    case "factory_not_configured":
      return c.json({ error: result.error }, 503);
  }
};
