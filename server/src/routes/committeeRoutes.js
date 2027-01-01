import { Router } from 'express';
import { PERMISSIONS } from '../constants/rbac.js';
import {
  createCommitteeMembershipHandler,
  createCommitteeTermHandler,
  deleteCommitteeMembershipHandler,
  getPublicCommitteeHandler,
  listCommitteeMembershipsHandler,
  listCommitteeTermsHandler,
  updateCommitteeMembershipHandler,
  updateCommitteeTermHandler,
} from '../controllers/leadershipController.js';
import { authenticate, requirePermission } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createCommitteeMembershipSchema,
  createCommitteeTermSchema,
  idParamSchema,
  updateCommitteeMembershipSchema,
  updateCommitteeTermSchema,
} from '../validators/leadershipValidators.js';

const router = Router();

router.get('/public', getPublicCommitteeHandler);

router.get(
  '/terms',
  authenticate,
  requirePermission(PERMISSIONS.COMMITTEE_MANAGE),
  listCommitteeTermsHandler
);
router.post(
  '/terms',
  authenticate,
  requirePermission(PERMISSIONS.COMMITTEE_MANAGE),
  validateRequest({ body: createCommitteeTermSchema }),
  createCommitteeTermHandler
);
router.patch(
  '/terms/:id',
  authenticate,
  requirePermission(PERMISSIONS.COMMITTEE_MANAGE),
  validateRequest({ params: idParamSchema, body: updateCommitteeTermSchema }),
  updateCommitteeTermHandler
);

router.get(
  '/memberships',
  authenticate,
  requirePermission(PERMISSIONS.COMMITTEE_MANAGE),
  listCommitteeMembershipsHandler
);
router.post(
  '/memberships',
  authenticate,
  requirePermission(PERMISSIONS.COMMITTEE_MANAGE),
  validateRequest({ body: createCommitteeMembershipSchema }),
  createCommitteeMembershipHandler
);
router.patch(
  '/memberships/:id',
  authenticate,
  requirePermission(PERMISSIONS.COMMITTEE_MANAGE),
  validateRequest({
    params: idParamSchema,
    body: updateCommitteeMembershipSchema,
  }),
  updateCommitteeMembershipHandler
);
router.delete(
  '/memberships/:id',
  authenticate,
  requirePermission(PERMISSIONS.COMMITTEE_MANAGE),
  validateRequest({ params: idParamSchema }),
  deleteCommitteeMembershipHandler
);

export default router;
