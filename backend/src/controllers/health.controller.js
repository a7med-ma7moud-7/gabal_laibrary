import { getHealthStatus } from '../services/health.service.js';
import { sendError, sendSuccess } from '../utils/apiResponse.js';

export async function getHealth(_req, res, next) {
  try {
    const { isHealthy, data } = await getHealthStatus();

    if (!isHealthy) {
      return sendError(res, {
        statusCode: 503,
        message: 'API is running, but database is unavailable',
        data,
      });
    }

    return sendSuccess(res, {
      statusCode: 200,
      message: 'API is running',
      data,
    });
  } catch (error) {
    return next(error);
  }
}
