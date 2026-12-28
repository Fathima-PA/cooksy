import { App } from "./app";
import { Database } from "./config/database";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { IdentityGrpcServer } from "./grpc/identity.grpc.server";

async function bootstrap(): Promise<void> {
  const database = Database.getInstance();
  await database.connect();

  const app = new App(database);
  const appInstance = app.getInstance();

  const server = appInstance.listen(env.port, () => {
    logger.info(`Identity Service HTTP running on http://localhost:${env.port}`);
  });

  const grpcServer = new IdentityGrpcServer(
    app.getAuthService(),
    app.getAdminService(),
    app.getKeycloakAuthService(),
    logger,
  );
  await grpcServer.start(env.grpcPort);

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    await grpcServer.stop();
    server.close(async () => {
      await database.disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch((error: unknown) => {
  logger.error("Failed to start Identity Service", {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
