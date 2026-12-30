import { PrismaClient } from "@prisma/client";
import { logger } from "./logger";

export class Database {
  private static instance: Database | null = null;
  private readonly client: PrismaClient;

  private constructor() {
    this.client = new PrismaClient();
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public async connect(): Promise<void> {
    await this.client.$connect();
    logger.info("PostgreSQL connected via Prisma");
  }

  public async disconnect(): Promise<void> {
    await this.client.$disconnect();
    logger.info("PostgreSQL disconnected");
  }

  public async isHealthy(): Promise<boolean> {
    try {
      await this.client.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  public getClient(): PrismaClient {
    return this.client;
  }
}
