import { listSystemRoles } from '../services/roleService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getRoles = asyncHandler(async (_req, res) => {
  const roles = await listSystemRoles();

  res.status(200).json({
    success: true,
    data: {
      roles,
    },
  });
});
