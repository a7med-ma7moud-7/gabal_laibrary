import { sendSuccess } from '../../utils/apiResponse.js';
import {
  createAdjustment,
  getInventoryOverview,
  getStockAdjustmentById,
  getStockMovementById,
  listInventoryProducts,
  listStockAdjustments,
  listStockMovements,
  reverseAdjustment,
} from './inventory.service.js';

export async function getOverviewHandler(_req, res, next) {
  try {
    const overview = await getInventoryOverview();
    return sendSuccess(res, {
      message: 'Inventory overview retrieved successfully',
      data: overview,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listInventoryProductsHandler(req, res, next) {
  try {
    const result = await listInventoryProducts(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Inventory products retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listMovementsHandler(req, res, next) {
  try {
    const result = await listStockMovements(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Stock movements retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMovementByIdHandler(req, res, next) {
  try {
    const movement = await getStockMovementById(req.params.id);
    return sendSuccess(res, {
      message: 'Stock movement retrieved successfully',
      data: { movement },
    });
  } catch (error) {
    return next(error);
  }
}

export async function listAdjustmentsHandler(req, res, next) {
  try {
    const result = await listStockAdjustments(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Stock adjustments retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAdjustmentByIdHandler(req, res, next) {
  try {
    const adjustment = await getStockAdjustmentById(req.params.id);
    return sendSuccess(res, {
      message: 'Stock adjustment retrieved successfully',
      data: { adjustment },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createAdjustmentHandler(req, res, next) {
  try {
    const adjustment = await createAdjustment(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Stock adjustment completed successfully',
      data: { adjustment },
    });
  } catch (error) {
    return next(error);
  }
}

export async function reverseAdjustmentHandler(req, res, next) {
  try {
    const adjustment = await reverseAdjustment(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Stock adjustment reversed with compensating movement',
      data: { adjustment },
    });
  } catch (error) {
    return next(error);
  }
}
