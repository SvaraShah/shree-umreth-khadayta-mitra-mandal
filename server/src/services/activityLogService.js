import { ActivityLog } from '../models/ActivityLog.js';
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
    resourceId: resourceId !== null && resourceId !== undefined ? String(resourceId) : null,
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
