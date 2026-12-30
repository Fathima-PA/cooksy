import { App } from "./app";
import { Database } from "./config/database";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { InventoryGrpcServer } from "./grpc/inventory.grpc.server";

async function bootstrap(): Promise<void> {
  const database = Database.getInstance();
  await database.connect();

  const app = new App(database);
  const server = app.getInstance().listen(env.port, () => {
    logger.info(`Inventory Service HTTP running on http://localhost:${env.port}`);
  });

  const grpcServer = new InventoryGrpcServer(
    app.getInventoryService(),
    app.getTokenVerifier(),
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
  logger.error("Failed to start Inventory Service", {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
