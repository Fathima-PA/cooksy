import dotenv from "dotenv";
import { App } from "./app";

dotenv.config();

const PORT = Number(process.env.PORT) || 4001;
const appInstance = new App().getInstance();

appInstance.listen(PORT, () => {
  console.log(`Identity Service running on http://localhost:${PORT}`);
});
