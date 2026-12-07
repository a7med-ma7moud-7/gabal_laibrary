import { sendSuccess } from '../../utils/apiResponse.js';
import {
  createExpense,
  createExpenseCategory,
  deleteExpenseCategory,
  exportExpensesCsv,
  getExpenseById,
  getExpenseCategoryById,
  listExpenseCategories,
  listExpenses,
  updateExpense,
  updateExpenseCategory,
  updateExpenseCategoryStatus,
  voidExpense,
} from './expenses.service.js';

export async function listExpenseCategoriesHandler(req, res, next) {
  try {
    const categories = await listExpenseCategories(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Expense categories retrieved successfully',
      data: { categories },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getExpenseCategoryByIdHandler(req, res, next) {
  try {
    const category = await getExpenseCategoryById(req.params.id);
    return sendSuccess(res, {
      message: 'Expense category retrieved successfully',
      data: { category },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createExpenseCategoryHandler(req, res, next) {
  try {
    const category = await createExpenseCategory(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Expense category created successfully',
      data: { category },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateExpenseCategoryHandler(req, res, next) {
  try {
    const category = await updateExpenseCategory(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'Expense category updated successfully',
      data: { category },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateExpenseCategoryStatusHandler(req, res, next) {
  try {
    const category = await updateExpenseCategoryStatus(
      req.params.id,
      req.body.isActive,
      req.user,
      req
    );
    return sendSuccess(res, {
      message: category.isActive
        ? 'Expense category activated successfully'
        : 'Expense category deactivated successfully',
      data: { category },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteExpenseCategoryHandler(req, res, next) {
  try {
    await deleteExpenseCategory(req.params.id, req.user, req);
    return sendSuccess(res, {
      message: 'Expense category removed successfully',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
}

export async function listExpensesHandler(req, res, next) {
  try {
    const result = await listExpenses(req.validatedQuery || req.query);
    return sendSuccess(res, {
      message: 'Expenses retrieved successfully',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getExpenseByIdHandler(req, res, next) {
  try {
    const expense = await getExpenseById(req.params.id);
    return sendSuccess(res, {
      message: 'Expense retrieved successfully',
      data: { expense },
    });
  } catch (error) {
    return next(error);
  }
}

export async function createExpenseHandler(req, res, next) {
  try {
    const expense = await createExpense(req.body, req.user, req);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Expense recorded successfully',
      data: { expense },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateExpenseHandler(req, res, next) {
  try {
    const expense = await updateExpense(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'Expense updated successfully',
      data: { expense },
    });
  } catch (error) {
    return next(error);
  }
}

export async function voidExpenseHandler(req, res, next) {
  try {
    const expense = await voidExpense(req.params.id, req.body, req.user, req);
    return sendSuccess(res, {
      message: 'Expense voided successfully',
      data: { expense },
    });
  } catch (error) {
    return next(error);
  }
}

export async function exportExpensesCsvHandler(req, res, next) {
  try {
    const csv = await exportExpensesCsv(req.validatedQuery || req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="gabal-expenses.csv"');
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
}
