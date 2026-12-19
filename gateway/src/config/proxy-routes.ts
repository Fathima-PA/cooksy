import { env } from "./env";

export interface ServiceProxyRoute {
  serviceName: string;
  prefixes: string[];
  targetUrl: string;
}

export const PROXY_ROUTES: ServiceProxyRoute[] = [
  {
    serviceName: "identity-service",
    prefixes: ["/api/v1/auth", "/api/v1/admin"],
    targetUrl: env.identityServiceUrl,
  },
];
