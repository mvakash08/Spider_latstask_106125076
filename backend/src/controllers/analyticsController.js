import { getAnalytics } from '../services/analytics.js';

export async function overview(req, res) {
  res.json(await getAnalytics(req.user));
}
