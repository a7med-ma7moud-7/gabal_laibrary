import { sendSuccess } from '../../utils/apiResponse.js';
import {
  cancelPurchase,
  createPurchase,
  getPurchaseById,
  listPurchases,
  receivePurchase,
  updatePurchase,
} from './purchases.service.js';

export async function listPurchasesHandler(req, res, next) {
  try {
    const result = await listPurchases(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Purchases retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getPurchaseByIdHandler(req, res, next) {
  try {
    const purchase = await getPurchaseById(req.params.id);
    return sendSuccess(res, {
      message: 'Purchase retrieved successfully',
      data: { purchase },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createPurchaseHandler(req, res, next) {
  try {
    const purchase = await createPurchase(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Draft purchase invoice created successfully',
      data: { purchase },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updatePurchaseHandler(req, res, next) {
  try {
    const purchase = await updatePurchase(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'Draft purchase invoice updated successfully',
      data: { purchase },
    });
  } catch (error) {
    return next(error);
  }
}

export async function receivePurchaseHandler(req, res, next) {
  try {
    const { purchase, costWarnings } = await receivePurchase(req.params.id, req.user, req);
    return sendSuccess(res, {
      message: 'Purchase received and inventory updated successfully',
      data: { purchase, costWarnings },
    });
  } catch (error) {
    return next(error);
  }
}

export async function cancelPurchaseHandler(req, res, next) {
  try {
    const purchase = await cancelPurchase(req.params.id, req.user, req);
    return sendSuccess(res, {
      message: 'Purchase draft cancelled successfully',
      data: { purchase },
    });
  } catch (error) {
    return next(error);
  }
}
