import { sendSuccess } from '../../utils/apiResponse.js';
import {
  createCategory,
  deleteCategory,
  getCategoryById,
  getCategoryTree,
  listCategories,
  updateCategory,
  updateCategoryStatus,
} from './categories.service.js';

export async function listCategoriesHandler(req, res, next) {
  try {
    const result = await listCategories(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Categories retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getCategoryTreeHandler(req, res, next) {
  try {
    const tree = await getCategoryTree(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Category hierarchy retrieved successfully',
      data: { tree },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getCategoryByIdHandler(req, res, next) {
  try {
    const category = await getCategoryById(req.params.id);
    return sendSuccess(res, {
      message: 'Category retrieved successfully',
      data: { category },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createCategoryHandler(req, res, next) {
  try {
    const category = await createCategory(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Category created successfully',
      data: { category },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateCategoryHandler(req, res, next) {
  try {
    const category = await updateCategory(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'Category updated successfully',
      data: { category },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateCategoryStatusHandler(req, res, next) {
  try {
    const category = await updateCategoryStatus(req.params.id, req.body.isActive, req.user, req);
    return sendSuccess(res, {
      message: category.isActive
        ? 'Category activated successfully'
        : 'Category deactivated successfully',
      data: { category },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteCategoryHandler(req, res, next) {
  try {
    await deleteCategory(req.params.id, req.user, req);
    return sendSuccess(res, {
      message: 'Category deleted successfully',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
}
