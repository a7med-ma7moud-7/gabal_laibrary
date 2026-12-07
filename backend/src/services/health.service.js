import { checkDatabaseConnection } from '../config/database.js';
import { env } from '../config/env.js';

export async function getHealthStatus() {
  const { connected } = await checkDatabaseConnection();
  const commitSha = process.env.VERCEL_GIT_COMMIT_SHA
    ? String(process.env.VERCEL_GIT_COMMIT_SHA).slice(0, 7)
    : 'local';

  return {
    isHealthy: connected,
    data: {
      api: 'healthy',
      database: connected ? 'connected' : 'disconnected',
      environment: env.NODE_ENV,
      version: '1.0.0',
      release: commitSha,
      timestamp: new Date().toISOString(),
    },
  };
}
