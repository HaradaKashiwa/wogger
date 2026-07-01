import { handleAdmin } from "./admin";
import { handleIngest } from "./ingest";
import { corsPreflight, errorResponse, type Env } from "./lib";
import { handleQuery } from "./query";

export type { Env };

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    if (request.method === "OPTIONS") return corsPreflight();

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path.startsWith("/api/")) {
      const ingest = await handleIngest(request, env, ctx, path);
      if (ingest) return ingest;

      const admin = await handleAdmin(request, env, path);
      if (admin) return admin;

      const query = await handleQuery(request, env, path, url);
      if (query) return query;

      return errorResponse("Not found", 404);
    }

    return env.ASSETS.fetch(request);
  },
};
