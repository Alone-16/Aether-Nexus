import type { Env } from './env';
import { authenticateRequest, handleCors, requireAuthResponse } from './middleware';
import { handleProtectedAuthRoutes, handlePublicAuthRoutes } from './routes/auth';
import { handleNexusRoutes } from './routes/nexus';
import { handleOverviewRoutes } from './routes/overview';
import { handleSearchRoutes } from './routes/search';
import { handleStatusRoutes } from './routes/status';
import { getUserCustomLinks } from './services/connectors';
import { buildEcosystemManifest } from './services/ecosystem';
import { errorResponse, successResponse } from './utils/response';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const requestId = crypto.randomUUID();
    const corsRes = handleCors(request);
    if (corsRes) return corsRes;

    const url = new URL(request.url);
    const pathname = url.pathname;

    // Non-API requests serve the compiled React SPA via Cloudflare Static Assets
    if (!pathname.startsWith('/v1/')) {
      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
      return new Response(
        'Aether Nexus API Worker running. Build static assets with `npm run build`.',
        { status: 200, headers: { 'Content-Type': 'text/plain' } }
      );
    }

    try {
      // Public health endpoint
      if (request.method === 'GET' && pathname === '/v1/health') {
        return successResponse(
          {
            service: 'aether-nexus',
            status: 'ok',
            environment: env.ENVIRONMENT || 'development',
            timestamp: Math.floor(Date.now() / 1000),
          },
          requestId
        );
      }

      // Public/optional-auth ecosystem manifest for shared 9-dot App Switcher
      if (request.method === 'GET' && pathname === '/v1/ecosystem') {
        const claims = await authenticateRequest(request, env);
        let satellites = [] as Awaited<ReturnType<typeof getUserCustomLinks>>['links'];
        if (claims?.sub) {
          const res = await getUserCustomLinks(env, claims.sub);
          satellites = res.links;
        }
        return successResponse(buildEcosystemManifest(request, env, satellites), requestId);
      }

      // Public auth routes (register, login, refresh, logout)
      const publicAuthRes = await handlePublicAuthRoutes(request, env, requestId, pathname);
      if (publicAuthRes) return publicAuthRes;

      // Authenticate remaining /v1/* routes
      const claims = await authenticateRequest(request, env);
      if (!claims || !claims.sub) {
        return requireAuthResponse(requestId);
      }

      const protectedAuthRes = await handleProtectedAuthRoutes(
        request,
        env,
        requestId,
        pathname,
        claims
      );
      if (protectedAuthRes) return protectedAuthRes;

      const overviewRes = await handleOverviewRoutes(request, env, requestId, pathname, claims);
      if (overviewRes) return overviewRes;

      const searchRes = await handleSearchRoutes(request, env, requestId, pathname, claims);
      if (searchRes) return searchRes;

      const statusRes = await handleStatusRoutes(request, env, requestId, pathname, claims);
      if (statusRes) return statusRes;

      const nexusRes = await handleNexusRoutes(request, env, requestId, pathname, claims);
      if (nexusRes) return nexusRes;

      return errorResponse(
        'NOT_FOUND',
        `Route not found: ${request.method} ${pathname}`,
        requestId,
        404
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal server error';
      console.error('[Aether Nexus Worker Error]', message);
      return errorResponse('INTERNAL_ERROR', message, requestId, 500);
    }
  },
};
