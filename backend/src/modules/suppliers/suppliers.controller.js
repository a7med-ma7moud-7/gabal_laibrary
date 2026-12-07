import { sendSuccess } from '../../utils/apiResponse.js';
import {
  createSupplier,
  deleteSupplier,
  getSupplierById,
  listSupplierPurchases,
  listSuppliers,
  updateSupplier,
  updateSupplierStatus,
} from './suppliers.service.js';

export async function listSuppliersHandler(req, res, next) {
  try {
    const result = await listSuppliers(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Suppliers retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSupplierByIdHandler(req, res, next) {
  try {
    const supplier = await getSupplierById(req.params.id);
    return sendSuccess(res, {
      message: 'Supplier retrieved successfully',
      data: { supplier },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createSupplierHandler(req, res, next) {
  try {
    const supplier = await createSupplier(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Supplier created successfully',
      data: { supplier },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateSupplierHandler(req, res, next) {
  try {
    const supplier = await updateSupplier(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'Supplier updated successfully',
      data: { supplier },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateSupplierStatusHandler(req, res, next) {
  try {
    const supplier = await updateSupplierStatus(req.params.id, req.body.isActive, req.user, req);
    return sendSuccess(res, {
      message: supplier.isActive
        ? 'Supplier activated successfully'
        : 'Supplier deactivated successfully',
      data: { supplier },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteSupplierHandler(req, res, next) {
  try {
    await deleteSupplier(req.params.id, req.user, req);
    return sendSuccess(res, {
      message: 'Supplier removed successfully',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listSupplierPurchasesHandler(req, res, next) {
  try {
    const result = await listSupplierPurchases(req.params.id, req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Supplier purchase history retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
