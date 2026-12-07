import { sendSuccess } from '../../utils/apiResponse.js';
import {
  cancelSale,
  checkoutSale,
  getSaleById,
  getSaleReceipt,
  getSalesSummary,
  listSales,
  searchPosProducts,
} from './sales.service.js';

export async function searchPosProductsHandler(req, res, next) {
  try {
    const result = await searchPosProducts(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'POS products retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function checkoutHandler(req, res, next) {
  try {
    const sale = await checkoutSale(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Sale completed successfully',
      data: { sale },
    });
  } catch (error) {
    return next(error);
  }
}

export async function listSalesHandler(req, res, next) {
  try {
    const result = await listSales(req.validatedQuery || req.query, req.user);
    return sendSuccess(res, {
      message: 'Sales retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSalesSummaryHandler(req, res, next) {
  try {
    const summary = await getSalesSummary(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Sales summary retrieved successfully',
      data: summary,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSaleByIdHandler(req, res, next) {
  try {
    const sale = await getSaleById(req.params.id, req.user);
    return sendSuccess(res, {
      message: 'Sale details retrieved successfully',
      data: { sale },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSaleReceiptHandler(req, res, next) {
  try {
    const receipt = await getSaleReceipt(req.params.id);
    return sendSuccess(res, {
      message: 'Sale receipt retrieved successfully',
      data: { receipt },
    });
  } catch (error) {
    return next(error);
  }
}

export async function cancelSaleHandler(req, res, next) {
  try {
    const sale = await cancelSale(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'Sale cancelled and stock restored successfully',
      data: { sale },
    });
  } catch (error) {
    return next(error);
  }
}
