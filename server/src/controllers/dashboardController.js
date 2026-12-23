import { getDashboardSummary } from '../services/dashboardService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const summary = await getDashboardSummary({ admin: req.admin });

  res.status(200).json({
    success: true,
    data: summary,
  });
});
