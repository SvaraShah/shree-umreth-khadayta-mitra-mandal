import {
  createCommitteeMembership,
  createCommitteeTerm,
  createPerson,
  createPresidentTenure,
  deleteCommitteeMembership,
  deletePresidentTenure,
  getPublicCommittee,
  getPublicPresidents,
  listAdminCommitteeMemberships,
  listAdminCommitteeTerms,
  listAdminPresidentTenures,
  listPersons,
  softDeletePerson,
  updateCommitteeMembership,
  updateCommitteeTerm,
  updatePerson,
  updatePresidentTenure,
} from '../services/leadershipService.js';

export async function getPublicPresidentsHandler(_req, res, next) {
  try {
    const data = await getPublicPresidents();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function listPersonsHandler(_req, res, next) {
  try {
    const persons = await listPersons();
    res.status(200).json({ success: true, data: { persons } });
  } catch (error) {
    next(error);
  }
}

export async function createPersonHandler(req, res, next) {
  try {
    const person = await createPerson({
      payload: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(201).json({ success: true, data: { person } });
  } catch (error) {
    next(error);
  }
}

export async function updatePersonHandler(req, res, next) {
  try {
    const person = await updatePerson({
      id: req.params.id,
      updates: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: { person } });
  } catch (error) {
    next(error);
  }
}

export async function deletePersonHandler(req, res, next) {
  try {
    const result = await softDeletePerson({
      id: req.params.id,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function listAdminPresidentTenuresHandler(_req, res, next) {
  try {
    const tenures = await listAdminPresidentTenures();
    res.status(200).json({ success: true, data: { tenures } });
  } catch (error) {
    next(error);
  }
}

export async function createPresidentTenureHandler(req, res, next) {
  try {
    const tenure = await createPresidentTenure({
      payload: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(201).json({ success: true, data: { tenure } });
  } catch (error) {
    next(error);
  }
}

export async function updatePresidentTenureHandler(req, res, next) {
  try {
    const tenure = await updatePresidentTenure({
      id: req.params.id,
      updates: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: { tenure } });
  } catch (error) {
    next(error);
  }
}

export async function deletePresidentTenureHandler(req, res, next) {
  try {
    const result = await deletePresidentTenure({
      id: req.params.id,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function getPublicCommitteeHandler(_req, res, next) {
  try {
    const data = await getPublicCommittee();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function listCommitteeTermsHandler(_req, res, next) {
  try {
    const terms = await listAdminCommitteeTerms();
    res.status(200).json({ success: true, data: { terms } });
  } catch (error) {
    next(error);
  }
}

export async function createCommitteeTermHandler(req, res, next) {
  try {
    const term = await createCommitteeTerm({
      payload: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(201).json({ success: true, data: { term } });
  } catch (error) {
    next(error);
  }
}

export async function updateCommitteeTermHandler(req, res, next) {
  try {
    const term = await updateCommitteeTerm({
      id: req.params.id,
      updates: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: { term } });
  } catch (error) {
    next(error);
  }
}

export async function listCommitteeMembershipsHandler(req, res, next) {
  try {
    const memberships = await listAdminCommitteeMemberships(
      req.query?.committeeTermId || null
    );
    res.status(200).json({ success: true, data: { memberships } });
  } catch (error) {
    next(error);
  }
}

export async function createCommitteeMembershipHandler(req, res, next) {
  try {
    const membership = await createCommitteeMembership({
      payload: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(201).json({ success: true, data: { membership } });
  } catch (error) {
    next(error);
  }
}

export async function updateCommitteeMembershipHandler(req, res, next) {
  try {
    const membership = await updateCommitteeMembership({
      id: req.params.id,
      updates: req.body,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: { membership } });
  } catch (error) {
    next(error);
  }
}

export async function deleteCommitteeMembershipHandler(req, res, next) {
  try {
    const result = await deleteCommitteeMembership({
      id: req.params.id,
      actorAdmin: req.admin,
      ipAddress: req.ip || '',
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}
