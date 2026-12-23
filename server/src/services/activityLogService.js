import { ActivityLog } from '../models/ActivityLog.js';
import { escapeRegExp } from '../utils/regex.js';
import { sanitizeMetadata } from '../utils/sanitizeLog.js';

export async function recordActivity(
  {
    actor = null,
    actorEmail = '',
    actorRole = '',
    action,
    resourceType,
    resourceId = null,
    summary,
    metadata = {},
    ipAddress = '',
  },
  session = null
) {
  const payload = {
    actor: actor || null,
    actorEmail: actorEmail ? String(actorEmail).trim().toLowerCase() : '',
    actorRole: actorRole ? String(actorRole).trim() : '',
    action,
    resourceType,
    resourceId:
      resourceId !== null && resourceId !== undefined
        ? String(resourceId)
        : null,
    summary,
    metadata: sanitizeMetadata(metadata),
    ipAddress: ipAddress ? String(ipAddress).slice(0, 128) : '',
  };

  if (session) {
    const [created] = await ActivityLog.create([payload], { session });
    return created;
  }

  return ActivityLog.create(payload);
}

export function serializeActivityLog(log) {
  return {
    id: log._id.toString(),
    actor: log.actor ? log.actor.toString() : null,
    actorEmail: log.actorEmail || '',
    actorRole: log.actorRole || '',
    action: log.action,
    resourceType: log.resourceType,
    resourceId: log.resourceId || null,
    summary: log.summary,
    metadata: sanitizeMetadata(log.metadata),
    ipAddress: log.ipAddress || '',
    createdAt: log.createdAt,
  };
}

export async function listActivityLogs({
  page = 1,
  limit = 20,
  action,
  actor,
  resourceType,
  fromDate,
  toDate,
  search,
}) {
  const filter = {};

  if (action && action.trim()) {
    filter.action = action.trim();
  }

  if (actor) {
    filter.actor = actor;
  }

  if (resourceType && resourceType.trim()) {
    filter.resourceType = resourceType.trim();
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
    filter.$or = [{ actorEmail: pattern }, { summary: pattern }];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    logs: items.map(serializeActivityLog),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
