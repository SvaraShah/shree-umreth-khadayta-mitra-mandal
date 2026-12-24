import { PERMISSIONS, SYSTEM_ROLES } from '../constants/rbac.js';
import { Admin } from '../models/Admin.js';
import { computeEnquirySubmissionHash, Enquiry } from '../models/Enquiry.js';
import { EnquirySubmissionLock } from '../models/EnquirySubmissionLock.js';
import { ApiError } from '../utils/ApiError.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { escapeRegExp } from '../utils/regex.js';
import { recordActivity } from './activityLogService.js';

const DUPLICATE_WINDOW_MS = 5 * 60 * 1000;
const LOCK_RETENTION_MS = 15 * 60 * 1000;
const MAX_LOCK_CONTENTION_ATTEMPTS = 5;

class LockContentionRetryError extends Error {
  constructor() {
    super('Concurrent duplicate lock contention');
    this.name = 'LockContentionRetryError';
  }
}

export function serializePublicEnquiryReceipt(enquiry) {
  return {
    id: enquiry._id.toString(),
    status: enquiry.status,
    submittedAt: enquiry.createdAt,
  };
}

export function serializeAdminEnquiry(enquiry) {
  const handledByDoc =
    enquiry.handledBy &&
    typeof enquiry.handledBy === 'object' &&
    enquiry.handledBy._id
      ? enquiry.handledBy
      : null;

  return {
    id: enquiry._id.toString(),
    fullName: enquiry.fullName,
    email: enquiry.email,
    phone: enquiry.phone || '',
    subject: enquiry.subject,
    message: enquiry.message,
    status: enquiry.status,
    adminNotes: enquiry.adminNotes || '',
    handledBy: handledByDoc
      ? {
          id: handledByDoc._id.toString(),
          fullName: handledByDoc.fullName || '',
          email: handledByDoc.email || '',
          role:
            handledByDoc.role && typeof handledByDoc.role === 'object'
              ? handledByDoc.role.name || ''
              : '',
        }
      : null,
    version: Number.isInteger(enquiry.version) ? enquiry.version : 0,
    createdAt: enquiry.createdAt,
    updatedAt: enquiry.updatedAt,
  };
}

function populateAssignee(query) {
  return query.populate({
    path: 'handledBy',
    select: 'fullName email role',
    populate: {
      path: 'role',
      select: 'name',
    },
  });
}

function formatMongooseValidationError(error) {
  if (error?.name !== 'ValidationError') {
    return error;
  }

  const details = Object.entries(error.errors || {}).map(([field, issue]) => ({
    field,
    message: issue?.message || 'Invalid field value.',
  }));

  return new ApiError(400, 'Enquiry validation failed.', details);
}

async function assertNoRecentCommittedEnquiry({
  submissionHash,
  windowStart,
  session,
}) {
  const query = Enquiry.findOne({
    submissionHash,
    createdAt: { $gte: windowStart },
  }).select('_id createdAt');

  if (session) {
    query.session(session);
  }

  const recentEnquiry = await query;
  if (recentEnquiry) {
    throw new ApiError(
      409,
      'Duplicate enquiry detected. Please wait at least 5 minutes before submitting the same enquiry again.'
    );
  }
}

async function createLockDocument({
  submissionHash,
  lastSubmittedAt,
  lockExpiry,
  session,
}) {
  try {
    const [createdLock] = await EnquirySubmissionLock.create(
      [
        {
          submissionHash,
          lastSubmittedAt,
          lockVersion: 1,
          expiresAt: lockExpiry,
        },
      ],
      session ? { session } : {}
    );
    return createdLock;
  } catch (error) {
    if (error?.code === 11000) {
      // Do not assume E11000 proves an enquiry was submitted; retry on a fresh
      // snapshot to inspect lock state and verified Enquiries rows directly.
      throw new LockContentionRetryError();
    }
    throw error;
  }
}

async function createEnquiryAndAudit({
  payload,
  submissionHash,
  ipAddress,
  session,
}) {
  const [created] = await Enquiry.create(
    [
      {
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone || '',
        subject: payload.subject,
        message: payload.message,
        status: 'new',
        adminNotes: '',
        handledBy: null,
        submissionHash,
        ipAddress: ipAddress ? String(ipAddress).slice(0, 128) : '',
        version: 0,
      },
    ],
    session ? { session } : {}
  );

  await recordActivity(
    {
      actor: null,
      actorEmail: '',
      actorRole: 'public',
      action: 'enquiry.submit',
      resourceType: 'enquiry',
      resourceId: created._id.toString(),
      summary: `Public contact enquiry received (${created._id.toString()})`,
      metadata: {
        enquiryId: created._id.toString(),
        status: created.status,
        hasPhone: Boolean(created.phone),
      },
      ipAddress,
    },
    session
  );

  return created;
}

export async function submitPublicEnquiry({ payload, ipAddress = '' }) {
  const submissionHash = computeEnquirySubmissionHash({
    email: payload.email,
    subject: payload.subject,
    message: payload.message,
  });

  for (let attempt = 1; attempt <= MAX_LOCK_CONTENTION_ATTEMPTS; attempt += 1) {
    try {
      const createdEnquiry = await runWithTransaction(async (session) => {
        const now = new Date();
        const windowStart = new Date(now.getTime() - DUPLICATE_WINDOW_MS);
        const lockExpiry = new Date(now.getTime() + LOCK_RETENTION_MS);

        if (!session) {
          return submitWithStandaloneLockFallback({
            payload,
            submissionHash,
            ipAddress,
            now,
            windowStart,
            lockExpiry,
          });
        }

        const existingLock = await EnquirySubmissionLock.findOne({
          submissionHash,
        }).session(session);

        if (existingLock) {
          const locked = await EnquirySubmissionLock.findOneAndUpdate(
            { _id: existingLock._id },
            { $inc: { lockVersion: 1 } },
            { new: true, session }
          );

          if (!locked) {
            throw new LockContentionRetryError();
          }

          await assertNoRecentCommittedEnquiry({
            submissionHash,
            windowStart,
            session,
          });

          const created = await createEnquiryAndAudit({
            payload,
            submissionHash,
            ipAddress,
            session,
          });

          await EnquirySubmissionLock.updateOne(
            { _id: locked._id },
            {
              $set: {
                lastSubmittedAt: now,
                expiresAt: lockExpiry,
              },
            },
            { session }
          );

          return created;
        }

        const createdLock = await createLockDocument({
          submissionHash,
          lastSubmittedAt: null,
          lockExpiry,
          session,
        });

        await assertNoRecentCommittedEnquiry({
          submissionHash,
          windowStart,
          session,
        });

        const created = await createEnquiryAndAudit({
          payload,
          submissionHash,
          ipAddress,
          session,
        });

        await EnquirySubmissionLock.updateOne(
          { _id: createdLock._id },
          {
            $set: {
              lastSubmittedAt: now,
              expiresAt: lockExpiry,
            },
          },
          { session }
        );

        return created;
      });

      return serializePublicEnquiryReceipt(createdEnquiry);
    } catch (error) {
      if (error instanceof LockContentionRetryError) {
        if (attempt < MAX_LOCK_CONTENTION_ATTEMPTS) {
          continue;
        }
        throw new ApiError(
          409,
          'Enquiry submission could not be serialized due to concurrent requests. Please try again.'
        );
      }

      throw formatMongooseValidationError(error);
    }
  }

  throw new ApiError(409, 'Enquiry submission could not be completed.');
}

async function submitWithStandaloneLockFallback({
  payload,
  submissionHash,
  ipAddress,
  now,
  windowStart,
  lockExpiry,
}) {
  const existingLock = await EnquirySubmissionLock.findOne({ submissionHash });
  let lockRecord = existingLock;
  let createdFreshLock = false;
  let previousLastSubmittedAt = existingLock?.lastSubmittedAt ?? null;

  if (!existingLock) {
    lockRecord = await createLockDocument({
      submissionHash,
      lastSubmittedAt: now,
      lockExpiry,
      session: null,
    });
    createdFreshLock = true;
  } else {
    const claimed = await EnquirySubmissionLock.findOneAndUpdate(
      {
        _id: existingLock._id,
        $or: [
          { lastSubmittedAt: null },
          { lastSubmittedAt: { $lt: windowStart } },
        ],
      },
      {
        $set: {
          lastSubmittedAt: now,
          expiresAt: lockExpiry,
        },
        $inc: { lockVersion: 1 },
      },
      { new: true }
    );

    if (!claimed) {
      const stillExists = await EnquirySubmissionLock.findById(
        existingLock._id
      ).select('_id');
      if (!stillExists) {
        throw new LockContentionRetryError();
      }

      await assertNoRecentCommittedEnquiry({
        submissionHash,
        windowStart,
        session: null,
      });

      // Lock timestamp was present without an active enquiry inside the window;
      // clear stale lease timestamp cleanly and retry.
      await EnquirySubmissionLock.updateOne(
        { _id: existingLock._id, lastSubmittedAt: { $gte: windowStart } },
        { $set: { lastSubmittedAt: null } }
      );
      throw new LockContentionRetryError();
    }

    lockRecord = claimed;
  }

  try {
    await assertNoRecentCommittedEnquiry({
      submissionHash,
      windowStart,
      session: null,
    });

    return await createEnquiryAndAudit({
      payload,
      submissionHash,
      ipAddress,
      session: null,
    });
  } catch (error) {
    if (createdFreshLock && lockRecord?._id) {
      await EnquirySubmissionLock.deleteOne({ _id: lockRecord._id }).catch(
        () => {}
      );
    } else if (lockRecord?._id) {
      await EnquirySubmissionLock.updateOne(
        { _id: lockRecord._id, lastSubmittedAt: now },
        { $set: { lastSubmittedAt: previousLastSubmittedAt } }
      ).catch(() => {});
    }
    throw error;
  }
}

export async function listEnquiries({
  page = 1,
  limit = 20,
  status,
  handledBy,
  search,
  fromDate,
  toDate,
  sortBy = 'createdAt',
  sortOrder = 'desc',
}) {
  const filter = {};

  if (status) {
    filter.status = status;
  }

  if (handledBy === 'unassigned') {
    filter.handledBy = null;
  } else if (handledBy) {
    filter.handledBy = handledBy;
  }

  if (fromDate || toDate) {
    filter.createdAt = {};
    if (fromDate) {
      filter.createdAt.$gte = fromDate;
    }
    if (toDate) {
      filter.createdAt.$lte = toDate;
    }
  }

  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegExp(search.trim()), 'i');
    filter.$or = [
      { fullName: pattern },
      { email: pattern },
      { subject: pattern },
    ];
  }

  const sortFieldMap = {
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    status: 'status',
  };
  const sortField = sortFieldMap[sortBy] || 'createdAt';
  const direction = sortOrder === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;

  const [enquiries, total] = await Promise.all([
    populateAssignee(
      Enquiry.find(filter)
        .sort({ [sortField]: direction, _id: direction })
        .skip(skip)
        .limit(limit)
    ),
    Enquiry.countDocuments(filter),
  ]);

  return {
    enquiries: enquiries.map(serializeAdminEnquiry),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getEnquiryById(enquiryId) {
  const enquiry = await populateAssignee(Enquiry.findById(enquiryId));
  if (!enquiry) {
    throw new ApiError(404, 'Enquiry not found.');
  }

  return serializeAdminEnquiry(enquiry);
}

export async function updateEnquiry({
  enquiryId,
  updates,
  actorAdmin,
  actorPermissions = [],
  ipAddress = '',
}) {
  if (
    updates.handledBy !== undefined &&
    !actorPermissions.includes(PERMISSIONS.ADMINS_MANAGE)
  ) {
    throw new ApiError(
      403,
      'Only Super Admin may assign or reassign enquiries.'
    );
  }

  try {
    const result = await runWithTransaction(async (session) => {
      const enquiryDoc = await Enquiry.findById(enquiryId).session(session);
      if (!enquiryDoc) {
        throw new ApiError(404, 'Enquiry not found.');
      }

      const currentVersion = Number.isInteger(enquiryDoc.version)
        ? enquiryDoc.version
        : 0;

      if (
        updates.expectedVersion !== undefined &&
        currentVersion !== updates.expectedVersion
      ) {
        throw new ApiError(
          409,
          'Enquiry has been updated by another request. Please refresh and try again.'
        );
      }

      const previousStatus = enquiryDoc.status;
      const previousNotes = enquiryDoc.adminNotes || '';
      const previousHandledBy = enquiryDoc.handledBy
        ? enquiryDoc.handledBy.toString()
        : null;

      let nextHandledBy = previousHandledBy;
      let nextHandledByRole = null;

      if (updates.handledBy === null) {
        nextHandledBy = null;
      } else if (typeof updates.handledBy === 'string') {
        const assignee = await Admin.findByIdAndUpdate(
          updates.handledBy,
          { $inc: { assignmentLockVersion: 1 } },
          { new: true, session }
        ).populate('role');

        if (!assignee) {
          throw new ApiError(
            400,
            'Selected assignee administrator does not exist.'
          );
        }

        if (!assignee.isActive) {
          throw new ApiError(
            400,
            'Enquiries can only be assigned to active Content Admin accounts.'
          );
        }

        if (assignee.onboardingStatus !== 'completed') {
          throw new ApiError(
            400,
            'Cannot assign enquiries to an administrator with pending onboarding.'
          );
        }

        if (assignee.role?.name !== SYSTEM_ROLES.CONTENT_ADMIN) {
          throw new ApiError(
            400,
            'Enquiries can only be assigned to active Content Admin accounts.'
          );
        }

        nextHandledBy = assignee._id.toString();
        nextHandledByRole = assignee.role.name;
      }

      const changedFields = [];

      if (updates.status !== undefined && updates.status !== previousStatus) {
        enquiryDoc.status = updates.status;
        changedFields.push('status');
      }

      if (
        updates.adminNotes !== undefined &&
        updates.adminNotes !== previousNotes
      ) {
        enquiryDoc.adminNotes = updates.adminNotes;
        changedFields.push('adminNotes');
      }

      let assignmentChanged = false;
      if (updates.handledBy !== undefined && nextHandledBy !== previousHandledBy) {
        enquiryDoc.handledBy = nextHandledBy;
        assignmentChanged = true;
        changedFields.push('handledBy');
      }

      if (changedFields.length === 0) {
        await populateAssignee(enquiryDoc);
        return enquiryDoc;
      }

      enquiryDoc.version = currentVersion + 1;
      await enquiryDoc.save({ session });
      await populateAssignee(enquiryDoc);

      let action = 'enquiry.update';
      if (assignmentChanged) {
        action = 'enquiry.assign';
      } else if (changedFields.includes('status')) {
        action = 'enquiry.status_change';
      }

      await recordActivity(
        {
          actor: actorAdmin._id,
          actorEmail: actorAdmin.email,
          actorRole: actorAdmin.role?.name || '',
          action,
          resourceType: 'enquiry',
          resourceId: enquiryDoc._id.toString(),
          summary: `${actorAdmin.role?.name || 'admin'} ${actorAdmin.email} updated enquiry ${enquiryDoc._id.toString()}`,
          metadata: {
            enquiryId: enquiryDoc._id.toString(),
            changedFields,
            previousStatus,
            newStatus: enquiryDoc.status,
            previousHandledBy,
            newHandledBy: nextHandledBy,
            assigneeRole: nextHandledByRole,
            previousVersion: currentVersion,
            newVersion: enquiryDoc.version,
          },
          ipAddress,
        },
        session
      );

      return enquiryDoc;
    });

    return serializeAdminEnquiry(result);
  } catch (error) {
    throw formatMongooseValidationError(error);
  }
}
