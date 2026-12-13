import { App } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";

const appInstance = new App().getInstance();

appInstance.listen(env.port, () => {
  logger.info(`Identity Service running on http://localhost:${env.port}`);
});
