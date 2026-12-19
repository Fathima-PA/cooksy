import { GatewayApp } from "./app";
import { env } from "./config/env";
import { logger } from "./config/logger";

const appInstance = new GatewayApp().getInstance();

appInstance.listen(env.port, () => {
  logger.info(`API Gateway running on http://localhost:${env.port}`);
});
