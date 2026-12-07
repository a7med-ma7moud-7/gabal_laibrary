import { sendSuccess } from '../../utils/apiResponse.js';
import {
  createProduct,
  deleteProduct,
  getProductById,
  listProducts,
  updateProduct,
  updateProductStatus,
} from './products.service.js';

export async function listProductsHandler(req, res, next) {
  try {
    const result = await listProducts(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Products retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getProductByIdHandler(req, res, next) {
  try {
    const product = await getProductById(req.params.id);
    return sendSuccess(res, {
      message: 'Product retrieved successfully',
      data: { product },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createProductHandler(req, res, next) {
  try {
    const product = await createProduct(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Product created successfully',
      data: { product },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateProductHandler(req, res, next) {
  try {
    const product = await updateProduct(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'Product updated successfully',
      data: { product },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateProductStatusHandler(req, res, next) {
  try {
    const product = await updateProductStatus(req.params.id, req.body.isActive, req.user, req);
    return sendSuccess(res, {
      message: product.isActive
        ? 'Product activated successfully'
        : 'Product deactivated successfully',
      data: { product },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteProductHandler(req, res, next) {
  try {
    await deleteProduct(req.params.id, req.user, req);
    return sendSuccess(res, {
      message: 'Product archived successfully',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
}
