import mongoose from 'mongoose';
import { SYSTEM_ROLES } from '../constants/rbac.js';
import { CommitteeMembership } from '../models/CommitteeMembership.js';
import { CommitteeTerm } from '../models/CommitteeTerm.js';
import { Person } from '../models/Person.js';
import { PresidentTenure } from '../models/PresidentTenure.js';
import { Role } from '../models/Role.js';
import { ApiError } from '../utils/ApiError.js';
import { runWithTransaction } from '../utils/dbTransaction.js';
import { recordActivity } from './activityLogService.js';

function hasNonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function serializePublicPerson(person) {
  if (!person) return null;
  const fullName = {
    en: person.fullName?.en ?? '',
    gu: person.fullName?.gu ?? '',
  };
  return {
    _id: person._id.toString(),
    id: person._id.toString(),
    fullName,
    name: fullName,
    biography: {
      en: person.biography?.en ?? '',
      gu: person.biography?.gu ?? '',
    },
    photo: {
      url: person.photo?.url ?? null,
      alt: {
        en: person.photo?.alt?.en ?? '',
        gu: person.photo?.alt?.gu ?? '',
      },
    },
  };
}

export function serializeAdminPerson(person) {
  if (!person) return null;
  return {
    ...serializePublicPerson(person),
    photo: {
      url: person.photo?.url ?? null,
      publicId: person.photo?.publicId ?? null,
      alt: {
        en: person.photo?.alt?.en ?? '',
        gu: person.photo?.alt?.gu ?? '',
      },
    },
    version: person.version ?? 0,
    createdAt: person.createdAt || null,
    updatedAt: person.updatedAt || null,
  };
}

export function serializePresidentTenure(tenure, { includePrivate = false } = {}) {
  const personObj =
    tenure.person && typeof tenure.person === 'object' && tenure.person._id
      ? includePrivate
        ? serializeAdminPerson(tenure.person)
        : serializePublicPerson(tenure.person)
      : null;

  const base = {
    _id: tenure._id.toString(),
    id: tenure._id.toString(),
    personId: personObj ? personObj.id : tenure.person?.toString(),
    person: personObj,
    fromYear: tenure.fromYear,
    toYear: tenure.toYear ?? null,
    isCurrent: tenure.toYear === null || tenure.toYear === undefined,
    achievements: {
      en: tenure.achievements?.en ?? '',
      gu: tenure.achievements?.gu ?? '',
    },
    displayOrder: tenure.displayOrder ?? 0,
    status: tenure.status,
    publishedAt: tenure.publishedAt || null,
  };

  if (includePrivate) {
    return {
      ...base,
      version: tenure.version ?? 0,
      createdAt: tenure.createdAt || null,
      updatedAt: tenure.updatedAt || null,
    };
  }
  return base;
}

export function serializeCommitteeTerm(term, { includePrivate = false } = {}) {
  const groupPhoto = {
    url: term.groupPhoto?.url ?? null,
    alt: {
      en: term.groupPhoto?.alt?.en ?? '',
      gu: term.groupPhoto?.alt?.gu ?? '',
    },
    ...(includePrivate ? { publicId: term.groupPhoto?.publicId ?? null } : {}),
  };

  return {
    _id: term._id.toString(),
    id: term._id.toString(),
    title: {
      en: term.title?.en ?? '',
      gu: term.title?.gu ?? '',
    },
    fromYear: term.fromYear,
    toYear: term.toYear ?? null,
    isCurrent: Boolean(term.isCurrent),
    groupPhoto,
    displayOrder: term.displayOrder ?? 0,
    status: term.status,
    publishedAt: term.publishedAt || null,
    ...(includePrivate
      ? {
          version: term.version ?? 0,
          createdAt: term.createdAt || null,
          updatedAt: term.updatedAt || null,
        }
      : {}),
  };
}

export function serializeCommitteeMembership(
  membership,
  { includePrivate = false } = {}
) {
  const personObj =
    membership.person &&
    typeof membership.person === 'object' &&
    membership.person._id
      ? includePrivate
        ? serializeAdminPerson(membership.person)
        : serializePublicPerson(membership.person)
      : null;

  return {
    _id: membership._id.toString(),
    id: membership._id.toString(),
    personId: personObj ? personObj.id : membership.person?.toString(),
    person: personObj,
    committeeTermId:
      membership.committeeTerm &&
      typeof membership.committeeTerm === 'object' &&
      membership.committeeTerm._id
        ? membership.committeeTerm._id.toString()
        : membership.committeeTerm?.toString(),
    designation: {
      en: membership.designation?.en ?? '',
      gu: membership.designation?.gu ?? '',
    },
    displayOrder: membership.displayOrder ?? 0,
    status: membership.status,
    publishedAt: membership.publishedAt || null,
    ...(includePrivate
      ? {
          version: membership.version ?? 0,
          createdAt: membership.createdAt || null,
          updatedAt: membership.updatedAt || null,
        }
      : {}),
  };
}

async function acquireLeadershipWriteLock(session) {
  await Role.findOneAndUpdate(
    { name: SYSTEM_ROLES.CONTENT_ADMIN },
    { $set: { updatedAt: new Date() } },
    { session }
  );
}

async function assertNoPresidentTenureOverlap({
  fromYear,
  toYear,
  excludeId = null,
  session,
}) {
  const query = { status: { $ne: 'archived' } };
  if (excludeId) {
    query._id = { $ne: excludeId };
  }

  const existingTenures = await PresidentTenure.find(query).session(session);
  const nextEnd = toYear === null || toYear === undefined ? 9999 : toYear;

  for (const existing of existingTenures) {
    const existingOngoing =
      existing.toYear === null || existing.toYear === undefined;
    const candidateOngoing = toYear === null || toYear === undefined;

    if (existingOngoing && candidateOngoing) {
      throw new ApiError(
        409,
        'An active ongoing presidential term already exists. Set an end year on the current term first.'
      );
    }

    const existingEnd = existingOngoing ? 9999 : existing.toYear;
    // Allow seamless boundary handoff (aTo === bFrom), forbid overlapping interiors.
    const overlaps = fromYear < existingEnd && existing.fromYear < nextEnd;
    if (overlaps) {
      throw new ApiError(
        409,
        `Presidential term (${fromYear}–${candidateOngoing ? 'Present' : toYear}) overlaps with an existing term (${existing.fromYear}–${existingOngoing ? 'Present' : existing.toYear}).`
      );
    }
  }
}

function assertBilingualPersonForPublish(person) {
  if (!person || person.isDeleted) {
    throw new ApiError(400, 'Referenced person profile is unavailable.');
  }
  if (!hasNonEmpty(person.fullName?.en) || !hasNonEmpty(person.fullName?.gu)) {
    throw new ApiError(
      400,
      'Person profile must include both English and Gujarati full names before publishing.'
    );
  }
}

// ==========================================
// PERSONS CRUD
// ==========================================

export async function listPersons() {
  const docs = await Person.find({ isDeleted: false }).sort({
    'fullName.en': 1,
  });
  return docs.map(serializeAdminPerson);
}

export async function createPerson({ payload, actorAdmin, ipAddress = '' }) {
  const created = await runWithTransaction(async (session) => {
    const [doc] = await Person.create(
      [
        {
          fullName: payload.fullName,
          biography: payload.biography || { en: '', gu: '' },
          photo: {
            url: payload.photo?.url ?? null,
            publicId: payload.photo?.publicId ?? null,
            alt: {
              en: payload.photo?.alt?.en ?? '',
              gu: payload.photo?.alt?.gu ?? '',
            },
          },
          createdBy: actorAdmin._id,
          updatedBy: actorAdmin._id,
        },
      ],
      { session }
    );

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'person.create',
        resourceType: 'person',
        resourceId: doc._id.toString(),
        summary: `Created person profile "${doc.fullName.en}"`,
        ipAddress,
      },
      session
    );

    return doc;
  });

  return serializeAdminPerson(created);
}

export async function updatePerson({
  id,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid person identifier.');
  }

  const updated = await runWithTransaction(async (session) => {
    const doc = await Person.findOne({ _id: id, isDeleted: false }).session(
      session
    );
    if (!doc) throw new ApiError(404, 'Person profile not found.');

    const currentVersion = doc.version ?? 0;
    if (
      updates.expectedVersion !== undefined &&
      updates.expectedVersion !== currentVersion
    ) {
      throw new ApiError(
        409,
        'Person profile was modified concurrently. Please reload.'
      );
    }

    if (updates.fullName) {
      if (updates.fullName.en !== undefined) doc.fullName.en = updates.fullName.en;
      if (updates.fullName.gu !== undefined) doc.fullName.gu = updates.fullName.gu;
    }
    if (updates.biography) {
      if (updates.biography.en !== undefined) doc.biography.en = updates.biography.en;
      if (updates.biography.gu !== undefined) doc.biography.gu = updates.biography.gu;
    }
    if (updates.photo) {
      doc.photo ??= { url: null, publicId: null, alt: {} };
      if (updates.photo.url !== undefined) doc.photo.url = updates.photo.url;
      if (updates.photo.publicId !== undefined) {
        doc.photo.publicId = updates.photo.publicId;
      }
      if (updates.photo.alt) {
        doc.photo.alt ??= {};
        if (updates.photo.alt.en !== undefined) {
          doc.photo.alt.en = updates.photo.alt.en;
        }
        if (updates.photo.alt.gu !== undefined) {
          doc.photo.alt.gu = updates.photo.alt.gu;
        }
      }
    }

    doc.updatedBy = actorAdmin._id;
    doc.version = currentVersion + 1;
    await doc.save({ session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'person.update',
        resourceType: 'person',
        resourceId: doc._id.toString(),
        summary: `Updated person profile "${doc.fullName.en}"`,
        ipAddress,
      },
      session
    );

    return doc;
  });

  return serializeAdminPerson(updated);
}

export async function softDeletePerson({ id, actorAdmin, ipAddress = '' }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid person identifier.');
  }

  return runWithTransaction(async (session) => {
    const doc = await Person.findOne({ _id: id, isDeleted: false }).session(
      session
    );
    if (!doc) throw new ApiError(404, 'Person profile not found.');

    const [activeTenures, activeMemberships] = await Promise.all([
      PresidentTenure.countDocuments({
        person: doc._id,
        status: { $ne: 'archived' },
      }).session(session),
      CommitteeMembership.countDocuments({
        person: doc._id,
        status: { $ne: 'archived' },
      }).session(session),
    ]);

    if (activeTenures > 0 || activeMemberships > 0) {
      throw new ApiError(
        409,
        'Cannot delete person profile while linked to active presidential tenures or committee memberships.'
      );
    }

    doc.isDeleted = true;
    doc.deletedAt = new Date();
    doc.deletedBy = actorAdmin._id;
    await doc.save({ session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'person.delete',
        resourceType: 'person',
        resourceId: doc._id.toString(),
        summary: `Archived/deleted person profile "${doc.fullName.en}"`,
        ipAddress,
      },
      session
    );

    return { deletedId: doc._id.toString() };
  });
}

// ==========================================
// PRESIDENTS TENURES
// ==========================================

export async function getPublicPresidents() {
  const tenures = await PresidentTenure.find({ status: 'published' })
    .populate({
      path: 'person',
      match: { isDeleted: false },
    })
    .sort({ fromYear: -1, displayOrder: 1 });

  const valid = tenures.filter((t) => Boolean(t.person));
  const serialized = valid.map((t) =>
    serializePresidentTenure(t, { includePrivate: false })
  );

  const byPerson = new Map();
  for (const item of serialized) {
    const arr = byPerson.get(item.personId) || [];
    arr.push({
      _id: item._id,
      fromYear: item.fromYear,
      toYear: item.toYear,
      isCurrent: item.isCurrent,
    });
    byPerson.set(item.personId, arr);
  }

  const timeline = serialized
    .map((item) => ({
      ...item,
      allPersonTenures: byPerson.get(item.personId) || [],
    }))
    .sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (b.fromYear !== a.fromYear) return b.fromYear - a.fromYear;
      return a.displayOrder - b.displayOrder;
    });

  const currentPresident = timeline.find((t) => t.isCurrent) || null;
  const personsMap = new Map();
  for (const item of timeline) {
    if (item.person && !personsMap.has(item.personId)) {
      personsMap.set(item.personId, item.person);
    }
  }

  return {
    persons: [...personsMap.values()],
    tenures: timeline,
    currentPresident,
  };
}

export async function listAdminPresidentTenures() {
  const tenures = await PresidentTenure.find({})
    .populate('person')
    .sort({ fromYear: -1, displayOrder: 1 });
  return tenures.map((t) =>
    serializePresidentTenure(t, { includePrivate: true })
  );
}

export async function createPresidentTenure({
  payload,
  actorAdmin,
  ipAddress = '',
}) {
  const created = await runWithTransaction(async (session) => {
    await acquireLeadershipWriteLock(session);

    const person = await Person.findOne({
      _id: payload.personId,
      isDeleted: false,
    }).session(session);
    if (!person) {
      throw new ApiError(404, 'Referenced person profile not found.');
    }

    if (payload.status !== 'archived') {
      await assertNoPresidentTenureOverlap({
        fromYear: payload.fromYear,
        toYear: payload.toYear ?? null,
        session,
      });
    }

    if (payload.status === 'published') {
      assertBilingualPersonForPublish(person);
    }

    const [doc] = await PresidentTenure.create(
      [
        {
          person: person._id,
          fromYear: payload.fromYear,
          toYear: payload.toYear ?? null,
          achievements: payload.achievements || { en: '', gu: '' },
          displayOrder: payload.displayOrder ?? 0,
          status: payload.status || 'draft',
          publishedAt: payload.status === 'published' ? new Date() : null,
          createdBy: actorAdmin._id,
          updatedBy: actorAdmin._id,
        },
      ],
      { session }
    );

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'president.create',
        resourceType: 'president',
        resourceId: doc._id.toString(),
        summary: `Created presidential tenure (${doc.fromYear}–${doc.toYear ?? 'Present'}) for ${person.fullName.en}`,
        ipAddress,
      },
      session
    );

    await doc.populate('person');
    return doc;
  });

  return serializePresidentTenure(created, { includePrivate: true });
}

export async function updatePresidentTenure({
  id,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid tenure identifier.');
  }

  const updated = await runWithTransaction(async (session) => {
    await acquireLeadershipWriteLock(session);

    const doc = await PresidentTenure.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Presidential tenure record not found.');

    const currentVersion = doc.version ?? 0;
    if (
      updates.expectedVersion !== undefined &&
      updates.expectedVersion !== currentVersion
    ) {
      throw new ApiError(
        409,
        'Presidential tenure was modified concurrently. Please reload.'
      );
    }

    let personId = doc.person;
    if (updates.personId) {
      const targetPerson = await Person.findOne({
        _id: updates.personId,
        isDeleted: false,
      }).session(session);
      if (!targetPerson) {
        throw new ApiError(404, 'Referenced person profile not found.');
      }
      personId = targetPerson._id;
      doc.person = personId;
    }

    const nextFromYear =
      updates.fromYear !== undefined ? updates.fromYear : doc.fromYear;
    const nextToYear =
      updates.toYear !== undefined ? updates.toYear : doc.toYear;
    if (nextToYear !== null && nextToYear < nextFromYear) {
      throw new ApiError(400, 'toYear must be null or >= fromYear.');
    }

    const nextStatus =
      updates.status !== undefined ? updates.status : doc.status;

    if (nextStatus !== 'archived') {
      await assertNoPresidentTenureOverlap({
        fromYear: nextFromYear,
        toYear: nextToYear,
        excludeId: doc._id,
        session,
      });
    }

    if (nextStatus === 'published') {
      const personDoc = await Person.findById(personId).session(session);
      assertBilingualPersonForPublish(personDoc);
      if (doc.status !== 'published') {
        doc.publishedAt = new Date();
      }
    }

    doc.fromYear = nextFromYear;
    doc.toYear = nextToYear;
    doc.status = nextStatus;

    if (updates.achievements) {
      if (updates.achievements.en !== undefined) {
        doc.achievements.en = updates.achievements.en;
      }
      if (updates.achievements.gu !== undefined) {
        doc.achievements.gu = updates.achievements.gu;
      }
    }
    if (updates.displayOrder !== undefined) {
      doc.displayOrder = updates.displayOrder;
    }

    doc.updatedBy = actorAdmin._id;
    doc.version = currentVersion + 1;
    await doc.save({ session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'president.update',
        resourceType: 'president',
        resourceId: doc._id.toString(),
        summary: `Updated presidential tenure (${doc.fromYear}–${doc.toYear ?? 'Present'})`,
        ipAddress,
      },
      session
    );

    await doc.populate('person');
    return doc;
  });

  return serializePresidentTenure(updated, { includePrivate: true });
}

export async function deletePresidentTenure({ id, actorAdmin, ipAddress = '' }) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid tenure identifier.');
  }

  return runWithTransaction(async (session) => {
    const doc = await PresidentTenure.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Presidential tenure record not found.');

    await PresidentTenure.deleteOne({ _id: doc._id }, { session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'president.delete',
        resourceType: 'president',
        resourceId: doc._id.toString(),
        summary: `Deleted presidential tenure record`,
        ipAddress,
      },
      session
    );

    return { deletedId: doc._id.toString() };
  });
}

// ==========================================
// COMMITTEE TERMS & MEMBERSHIPS
// ==========================================

export async function getPublicCommittee() {
  let term = await CommitteeTerm.findOne({
    status: 'published',
    isCurrent: true,
  });
  if (!term) {
    term = await CommitteeTerm.findOne({ status: 'published' }).sort({
      fromYear: -1,
    });
  }

  if (!term) {
    return { term: null, members: [], persons: [] };
  }

  const memberships = await CommitteeMembership.find({
    committeeTerm: term._id,
    status: 'published',
  })
    .populate({ path: 'person', match: { isDeleted: false } })
    .sort({ displayOrder: 1 });

  const valid = memberships.filter((m) => Boolean(m.person));
  const serializedMembers = valid.map((m) =>
    serializeCommitteeMembership(m, { includePrivate: false })
  );

  const personsMap = new Map();
  for (const m of serializedMembers) {
    if (m.person && !personsMap.has(m.personId)) {
      personsMap.set(m.personId, m.person);
    }
  }

  return {
    term: serializeCommitteeTerm(term, { includePrivate: false }),
    members: serializedMembers,
    persons: [...personsMap.values()],
  };
}

export async function listAdminCommitteeTerms() {
  const terms = await CommitteeTerm.find({}).sort({
    isCurrent: -1,
    fromYear: -1,
    displayOrder: 1,
  });
  return terms.map((t) => serializeCommitteeTerm(t, { includePrivate: true }));
}

export async function createCommitteeTerm({
  payload,
  actorAdmin,
  ipAddress = '',
}) {
  const created = await runWithTransaction(async (session) => {
    if (payload.isCurrent) {
      await CommitteeTerm.updateMany(
        { isCurrent: true },
        { $set: { isCurrent: false } },
        { session }
      );
    }

    if (
      payload.status === 'published' &&
      (!hasNonEmpty(payload.title?.en) || !hasNonEmpty(payload.title?.gu))
    ) {
      throw new ApiError(
        400,
        'Committee term requires both English and Gujarati titles before publishing.'
      );
    }

    const [doc] = await CommitteeTerm.create(
      [
        {
          title: payload.title,
          fromYear: payload.fromYear,
          toYear: payload.toYear ?? null,
          isCurrent: Boolean(payload.isCurrent),
          groupPhoto: {
            url: payload.groupPhoto?.url ?? null,
            publicId: payload.groupPhoto?.publicId ?? null,
            alt: {
              en: payload.groupPhoto?.alt?.en ?? '',
              gu: payload.groupPhoto?.alt?.gu ?? '',
            },
          },
          displayOrder: payload.displayOrder ?? 0,
          status: payload.status || 'draft',
          publishedAt: payload.status === 'published' ? new Date() : null,
          createdBy: actorAdmin._id,
          updatedBy: actorAdmin._id,
        },
      ],
      { session }
    );

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'committee.term_create',
        resourceType: 'committee_term',
        resourceId: doc._id.toString(),
        summary: `Created committee term "${doc.title.en}"`,
        ipAddress,
      },
      session
    );

    return doc;
  });

  return serializeCommitteeTerm(created, { includePrivate: true });
}

export async function updateCommitteeTerm({
  id,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid committee term identifier.');
  }

  const updated = await runWithTransaction(async (session) => {
    const doc = await CommitteeTerm.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Committee term not found.');

    const currentVersion = doc.version ?? 0;
    if (
      updates.expectedVersion !== undefined &&
      updates.expectedVersion !== currentVersion
    ) {
      throw new ApiError(
        409,
        'Committee term was modified concurrently. Please reload.'
      );
    }

    if (updates.title) {
      if (updates.title.en !== undefined) doc.title.en = updates.title.en;
      if (updates.title.gu !== undefined) doc.title.gu = updates.title.gu;
    }

    const nextFrom =
      updates.fromYear !== undefined ? updates.fromYear : doc.fromYear;
    const nextTo = updates.toYear !== undefined ? updates.toYear : doc.toYear;
    if (nextTo !== null && nextTo < nextFrom) {
      throw new ApiError(400, 'toYear must be null or >= fromYear.');
    }
    doc.fromYear = nextFrom;
    doc.toYear = nextTo;

    if (updates.isCurrent !== undefined) {
      if (updates.isCurrent) {
        await CommitteeTerm.updateMany(
          { _id: { $ne: doc._id }, isCurrent: true },
          { $set: { isCurrent: false } },
          { session }
        );
      }
      doc.isCurrent = updates.isCurrent;
    }

    if (updates.groupPhoto) {
      doc.groupPhoto ??= { url: null, publicId: null, alt: {} };
      if (updates.groupPhoto.url !== undefined) {
        doc.groupPhoto.url = updates.groupPhoto.url;
      }
      if (updates.groupPhoto.publicId !== undefined) {
        doc.groupPhoto.publicId = updates.groupPhoto.publicId;
      }
      if (updates.groupPhoto.alt) {
        doc.groupPhoto.alt ??= {};
        if (updates.groupPhoto.alt.en !== undefined) {
          doc.groupPhoto.alt.en = updates.groupPhoto.alt.en;
        }
        if (updates.groupPhoto.alt.gu !== undefined) {
          doc.groupPhoto.alt.gu = updates.groupPhoto.alt.gu;
        }
      }
    }

    if (updates.displayOrder !== undefined) {
      doc.displayOrder = updates.displayOrder;
    }

    if (updates.status !== undefined) {
      if (
        updates.status === 'published' &&
        (!hasNonEmpty(doc.title?.en) || !hasNonEmpty(doc.title?.gu))
      ) {
        throw new ApiError(
          400,
          'Committee term requires both English and Gujarati titles before publishing.'
        );
      }
      if (updates.status === 'published' && doc.status !== 'published') {
        doc.publishedAt = new Date();
      }
      doc.status = updates.status;
    }

    doc.updatedBy = actorAdmin._id;
    doc.version = currentVersion + 1;
    await doc.save({ session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'committee.term_update',
        resourceType: 'committee_term',
        resourceId: doc._id.toString(),
        summary: `Updated committee term "${doc.title.en}"`,
        ipAddress,
      },
      session
    );

    return doc;
  });

  return serializeCommitteeTerm(updated, { includePrivate: true });
}

export async function listAdminCommitteeMemberships(committeeTermId = null) {
  const filter = {};
  if (committeeTermId && mongoose.Types.ObjectId.isValid(committeeTermId)) {
    filter.committeeTerm = committeeTermId;
  }

  const memberships = await CommitteeMembership.find(filter)
    .populate('person')
    .sort({ displayOrder: 1, createdAt: 1 });

  return memberships.map((m) =>
    serializeCommitteeMembership(m, { includePrivate: true })
  );
}

export async function createCommitteeMembership({
  payload,
  actorAdmin,
  ipAddress = '',
}) {
  const created = await runWithTransaction(async (session) => {
    const [person, term] = await Promise.all([
      Person.findOne({ _id: payload.personId, isDeleted: false }).session(
        session
      ),
      CommitteeTerm.findById(payload.committeeTermId).session(session),
    ]);

    if (!person) {
      throw new ApiError(404, 'Referenced person profile not found.');
    }
    if (!term) {
      throw new ApiError(404, 'Referenced committee term not found.');
    }

    if (payload.status === 'published') {
      assertBilingualPersonForPublish(person);
      if (
        !hasNonEmpty(payload.designation?.en) ||
        !hasNonEmpty(payload.designation?.gu)
      ) {
        throw new ApiError(
          400,
          'Designation must include both English and Gujarati labels before publishing.'
        );
      }
    }

    const [doc] = await CommitteeMembership.create(
      [
        {
          person: person._id,
          committeeTerm: term._id,
          designation: payload.designation,
          displayOrder: payload.displayOrder ?? 0,
          status: payload.status || 'draft',
          publishedAt: payload.status === 'published' ? new Date() : null,
          createdBy: actorAdmin._id,
          updatedBy: actorAdmin._id,
        },
      ],
      { session }
    );

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'committee.membership_create',
        resourceType: 'committee_membership',
        resourceId: doc._id.toString(),
        summary: `Added committee member ${person.fullName.en} (${doc.designation.en})`,
        ipAddress,
      },
      session
    );

    await doc.populate('person');
    return doc;
  });

  return serializeCommitteeMembership(created, { includePrivate: true });
}

export async function updateCommitteeMembership({
  id,
  updates,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid committee membership identifier.');
  }

  const updated = await runWithTransaction(async (session) => {
    const doc = await CommitteeMembership.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Committee membership not found.');

    const currentVersion = doc.version ?? 0;
    if (
      updates.expectedVersion !== undefined &&
      updates.expectedVersion !== currentVersion
    ) {
      throw new ApiError(
        409,
        'Committee membership was modified concurrently. Please reload.'
      );
    }

    if (updates.personId) {
      const person = await Person.findOne({
        _id: updates.personId,
        isDeleted: false,
      }).session(session);
      if (!person) throw new ApiError(404, 'Referenced person profile not found.');
      doc.person = person._id;
    }

    if (updates.committeeTermId) {
      const term = await CommitteeTerm.findById(updates.committeeTermId).session(
        session
      );
      if (!term) {
        throw new ApiError(404, 'Referenced committee term not found.');
      }
      doc.committeeTerm = term._id;
    }

    if (updates.designation) {
      if (updates.designation.en !== undefined) {
        doc.designation.en = updates.designation.en;
      }
      if (updates.designation.gu !== undefined) {
        doc.designation.gu = updates.designation.gu;
      }
    }

    if (updates.displayOrder !== undefined) {
      doc.displayOrder = updates.displayOrder;
    }

    if (updates.status !== undefined) {
      if (updates.status === 'published') {
        const personDoc = await Person.findById(doc.person).session(session);
        assertBilingualPersonForPublish(personDoc);
        if (
          !hasNonEmpty(doc.designation?.en) ||
          !hasNonEmpty(doc.designation?.gu)
        ) {
          throw new ApiError(
            400,
            'Designation must include both English and Gujarati labels before publishing.'
          );
        }
        if (doc.status !== 'published') {
          doc.publishedAt = new Date();
        }
      }
      doc.status = updates.status;
    }

    doc.updatedBy = actorAdmin._id;
    doc.version = currentVersion + 1;
    await doc.save({ session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'committee.membership_update',
        resourceType: 'committee_membership',
        resourceId: doc._id.toString(),
        summary: `Updated committee membership (${doc.designation.en})`,
        ipAddress,
      },
      session
    );

    await doc.populate('person');
    return doc;
  });

  return serializeCommitteeMembership(updated, { includePrivate: true });
}

export async function deleteCommitteeMembership({
  id,
  actorAdmin,
  ipAddress = '',
}) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid committee membership identifier.');
  }

  return runWithTransaction(async (session) => {
    const doc = await CommitteeMembership.findById(id).session(session);
    if (!doc) throw new ApiError(404, 'Committee membership not found.');

    await CommitteeMembership.deleteOne({ _id: doc._id }, { session });

    await recordActivity(
      {
        actor: actorAdmin._id,
        actorEmail: actorAdmin.email,
        actorRole: actorAdmin.role?.name || '',
        action: 'committee.membership_delete',
        resourceType: 'committee_membership',
        resourceId: doc._id.toString(),
        summary: `Removed committee membership record`,
        ipAddress,
      },
      session
    );

    return { deletedId: doc._id.toString() };
  });
}
