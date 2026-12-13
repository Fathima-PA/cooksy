import { PrismaClient } from "@prisma/client";
import { logger } from "./logger";

export class Database {
  private static instance: Database | null = null;
  private readonly prisma: PrismaClient;

  private constructor() {
    this.prisma = new PrismaClient();
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public getClient(): PrismaClient {
    return this.prisma;
  }

  public async connect(): Promise<void> {
    await this.prisma.$connect();
    logger.info("PostgreSQL connected via Prisma");
  }

  public async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
    logger.info("PostgreSQL disconnected");
  }

  public async isHealthy(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
