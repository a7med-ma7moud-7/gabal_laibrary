import * as userActivityService from './userActivity.service.js';

export async function getOverview(req, res) {
  const data = await userActivityService.getUserActivityOverview();
  res.json({ success: true, data });
}

export async function getRecent(req, res) {
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const data = await userActivityService.getRecentUserActivity(limit);
  res.json({ success: true, data });
}

export async function getByUserId(req, res) {
  const limit = req.query.limit ? Number(req.query.limit) : 20;
  const data = await userActivityService.getUserActivityByUserId(req.params.userId, limit);
  res.json({ success: true, data });
}
