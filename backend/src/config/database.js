import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis;

export function getPrismaClient() {
  if (!globalForPrisma.__gabalPrisma) {
    globalForPrisma.__gabalPrisma = new PrismaClient({
      log: env.isDevelopment ? ['warn', 'error'] : ['error'],
      transactionOptions: {
        maxWait: 15000,
        timeout: 25000,
      },
    });
  }

  return globalForPrisma.__gabalPrisma;
}

export function setPrismaClientForTesting(testClient) {
  if (!env.isTest) {
    throw new Error('setPrismaClientForTesting can only be used when NODE_ENV=test');
  }
  globalForPrisma.__gabalPrisma = testClient;
}

export async function checkDatabaseConnection() {
  if (!env.DATABASE_URL && !env.isTest) {
    return { connected: false };
  }

  try {
    const prisma = getPrismaClient();
    await prisma.$queryRaw`SELECT 1`;
    return { connected: true };
  } catch (error) {
    if (!env.isProduction) {
      console.error('Database health check failed:', error.code || error.name || 'ConnectionError');
    }
    return { connected: false };
  }
}

export async function disconnectDatabase() {
  if (globalForPrisma.__gabalPrisma && typeof globalForPrisma.__gabalPrisma.$disconnect === 'function') {
    await globalForPrisma.__gabalPrisma.$disconnect();
    globalForPrisma.__gabalPrisma = undefined;
  }
}
