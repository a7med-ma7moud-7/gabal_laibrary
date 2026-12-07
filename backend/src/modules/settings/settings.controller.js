import { AppError } from '../../utils/AppError.js';
import { SETTING_CATEGORIES } from './settingsCatalog.js';
import * as settingsService from './settings.service.js';

export async function getAllSettings(req, res) {
  const data = await settingsService.getAllSettings();
  res.json({ success: true, data });
}

export async function getSettingsByCategory(req, res) {
  const data = await settingsService.getSettingsByCategory(req.params.category);
  res.json({ success: true, data });
}

export async function updateSettingsByCategory(req, res) {
  const { category } = req.params;
  const catMeta = SETTING_CATEGORIES[category];
  if (!catMeta) {
    throw new AppError(`Unsupported settings category: ${category}`, 404, {
      code: 'SETTINGS_CATEGORY_NOT_FOUND',
    });
  }

  const userPermissions = req.user?.permissions || [];
  if (!userPermissions.includes(catMeta.updatePermission)) {
    throw new AppError('You do not have permission to update this settings category', 403, {
      code: 'FORBIDDEN',
    });
  }

  const data = await settingsService.updateSettingsByCategory(category, req.body, req.user, req);
  res.json({ success: true, message: 'Settings updated successfully', data });
}

export async function validateSettings(req, res) {
  const { category, values } = req.body;
  const validated = settingsService.validateCategoryValues(category, values);
  res.json({ success: true, data: { valid: true, category, values: validated } });
}
