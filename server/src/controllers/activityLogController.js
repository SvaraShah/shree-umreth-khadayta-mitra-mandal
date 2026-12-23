import { listActivityLogs } from '../services/activityLogService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getActivityLogs = asyncHandler(async (req, res) => {
  const result = await listActivityLogs(req.validated.query);

  res.status(200).json({
    success: true,
    data: {
      logs: result.logs,
    },
    meta: {
      pagination: result.pagination,
    },
  });
});
