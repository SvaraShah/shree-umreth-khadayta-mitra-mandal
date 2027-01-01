export const PAGE_STATUSES = Object.freeze([
  'draft',
  'published',
  'unpublished',
  'archived',
]);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MAX_INITIATIVES = 12;

export const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  draft: Object.freeze(['published', 'archived']),
  published: Object.freeze(['unpublished', 'archived']),
  unpublished: Object.freeze(['published', 'archived']),
  archived: Object.freeze(['draft', 'unpublished']),
});

export const PAGE_FIELD_LIMITS = Object.freeze({
  slug: { min: 2, max: 80 },
  title: { enMax: 160, guMax: 240 },
  subtitle: { enMax: 300, guMax: 450 },
  establishmentYear: { enMax: 80, guMax: 120 },
  introduction: { enMax: 2000, guMax: 3000 },
  history: { enMax: 5000, guMax: 7500 },
  vision: { enMax: 2000, guMax: 3000 },
  mission: { enMax: 2000, guMax: 3000 },
  values: { enMax: 1000, guMax: 1500 },
  initiative: {
    keyMax: 60,
    titleEnMax: 160,
    titleGuMax: 240,
    descEnMax: 1200,
    descGuMax: 1800,
  },
});

const BILINGUAL_TEXT_KEYS = Object.freeze([
  'title',
  'subtitle',
  'introduction',
  'history',
  'vision',
  'mission',
  'values',
]);

export function getPermittedLifecycleTransitions(status) {
  return ALLOWED_STATUS_TRANSITIONS[status] || [];
}

export function isProtectedSystemPage(page) {
  if (!page) return false;
  return Boolean(page.isSystem) || String(page.slug || '').toLowerCase() === 'about';
}

export function hasDisallowedControlChars(value) {
  const str = String(value || '');
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127
    ) {
      return true;
    }
  }
  return false;
}

function trimStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function hasText(value) {
  return trimStr(value).length > 0;
}

export function createInitialPageFormValues(page = null) {
  const rawInitiatives = Array.isArray(page?.initiatives)
    ? [...page.initiatives].sort(
        (a, b) => (a?.displayOrder ?? 0) - (b?.displayOrder ?? 0)
      )
    : [];

  return {
    slug: page?.slug || '',
    title: {
      en: page?.title?.en || '',
      gu: page?.title?.gu || '',
    },
    subtitle: {
      en: page?.subtitle?.en || '',
      gu: page?.subtitle?.gu || '',
    },
    establishmentYear: {
      en: page?.establishmentYear?.en ?? '',
      gu: page?.establishmentYear?.gu ?? '',
    },
    introduction: {
      en: page?.introduction?.en || '',
      gu: page?.introduction?.gu || '',
    },
    history: {
      en: page?.history?.en || '',
      gu: page?.history?.gu || '',
    },
    vision: {
      en: page?.vision?.en || '',
      gu: page?.vision?.gu || '',
    },
    mission: {
      en: page?.mission?.en || '',
      gu: page?.mission?.gu || '',
    },
    values: {
      en: page?.values?.en || '',
      gu: page?.values?.gu || '',
    },
    initiatives: rawInitiatives.map((item, index) => ({
      key: item?.key || '',
      title: {
        en: item?.title?.en || '',
        gu: item?.title?.gu || '',
      },
      description: {
        en: item?.description?.en || '',
        gu: item?.description?.gu || '',
      },
      displayOrder:
        typeof item?.displayOrder === 'number' ? item.displayOrder : index,
    })),
  };
}

function validateBilingualLength(
  errors,
  fieldKey,
  obj,
  enMax,
  guMax,
  t,
  { requireEn = false } = {}
) {
  const enVal = trimStr(obj?.en);
  const guVal = trimStr(obj?.gu);

  if (requireEn && !enVal) {
    errors[`${fieldKey}.en`] = t('adminPortal.pages.validation.titleEnRequired');
  } else if (enVal.length > enMax) {
    errors[`${fieldKey}.en`] = t('adminPortal.pages.validation.maxLengthExceeded');
  } else if (hasDisallowedControlChars(enVal)) {
    errors[`${fieldKey}.en`] = t('adminPortal.pages.validation.controlChars');
  }

  if (guVal.length > guMax) {
    errors[`${fieldKey}.gu`] = t('adminPortal.pages.validation.maxLengthExceeded');
  } else if (hasDisallowedControlChars(guVal)) {
    errors[`${fieldKey}.gu`] = t('adminPortal.pages.validation.controlChars');
  }
}

export function validatePageForm(
  values,
  t,
  { isNew = true, isSystemPage = false } = {}
) {
  const errors = {};
  const normalizedSlug = trimStr(values?.slug).toLowerCase();

  if (!isSystemPage) {
    if (!normalizedSlug) {
      errors.slug = t('adminPortal.pages.validation.slugRequired');
    } else if (
      normalizedSlug.length < PAGE_FIELD_LIMITS.slug.min ||
      normalizedSlug.length > PAGE_FIELD_LIMITS.slug.max ||
      !SLUG_REGEX.test(normalizedSlug)
    ) {
      errors.slug = t('adminPortal.pages.validation.slugFormat');
    } else if (normalizedSlug === 'about') {
      errors.slug = isNew
        ? t('adminPortal.pages.validation.aboutReservedCreate')
        : t('adminPortal.pages.validation.aboutReservedRename');
    }
  }

  validateBilingualLength(
    errors,
    'title',
    values?.title,
    PAGE_FIELD_LIMITS.title.enMax,
    PAGE_FIELD_LIMITS.title.guMax,
    t,
    { requireEn: true }
  );

  for (const fieldKey of [
    'subtitle',
    'establishmentYear',
    'introduction',
    'history',
    'vision',
    'mission',
    'values',
  ]) {
    const limits = PAGE_FIELD_LIMITS[fieldKey];
    validateBilingualLength(
      errors,
      fieldKey,
      values?.[fieldKey],
      limits.enMax,
      limits.guMax,
      t
    );
  }

  const initiatives = Array.isArray(values?.initiatives)
    ? values.initiatives
    : [];
  if (initiatives.length > MAX_INITIATIVES) {
    errors.initiatives = t('adminPortal.pages.validation.initiativesMax');
  }

  const seenKeys = new Set();
  initiatives.forEach((item, index) => {
    const keyVal = trimStr(item?.key);
    const keyLower = keyVal.toLowerCase();

    if (!keyVal) {
      errors[`initiatives.${index}.key`] = t(
        'adminPortal.pages.validation.initiativeKeyRequired'
      );
    } else if (keyVal.length > PAGE_FIELD_LIMITS.initiative.keyMax) {
      errors[`initiatives.${index}.key`] = t(
        'adminPortal.pages.validation.maxLengthExceeded'
      );
    } else if (hasDisallowedControlChars(keyVal)) {
      errors[`initiatives.${index}.key`] = t(
        'adminPortal.pages.validation.controlChars'
      );
    } else if (seenKeys.has(keyLower)) {
      errors[`initiatives.${index}.key`] = t(
        'adminPortal.pages.validation.initiativeKeyDuplicate'
      );
    } else {
      seenKeys.add(keyLower);
    }

    const titleEn = trimStr(item?.title?.en);
    const titleGu = trimStr(item?.title?.gu);
    const descEn = trimStr(item?.description?.en);
    const descGu = trimStr(item?.description?.gu);

    if (titleEn.length > PAGE_FIELD_LIMITS.initiative.titleEnMax) {
      errors[`initiatives.${index}.title.en`] = t(
        'adminPortal.pages.validation.maxLengthExceeded'
      );
    }
    if (titleGu.length > PAGE_FIELD_LIMITS.initiative.titleGuMax) {
      errors[`initiatives.${index}.title.gu`] = t(
        'adminPortal.pages.validation.maxLengthExceeded'
      );
    }
    if (descEn.length > PAGE_FIELD_LIMITS.initiative.descEnMax) {
      errors[`initiatives.${index}.description.en`] = t(
        'adminPortal.pages.validation.maxLengthExceeded'
      );
    }
    if (descGu.length > PAGE_FIELD_LIMITS.initiative.descGuMax) {
      errors[`initiatives.${index}.description.gu`] = t(
        'adminPortal.pages.validation.maxLengthExceeded'
      );
    }
    if (
      hasDisallowedControlChars(titleEn) ||
      hasDisallowedControlChars(titleGu) ||
      hasDisallowedControlChars(descEn) ||
      hasDisallowedControlChars(descGu)
    ) {
      errors[`initiatives.${index}.text`] = t(
        'adminPortal.pages.validation.controlChars'
      );
    }
  });

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Computes exact pre-publish completeness matching server/src/models/Page.js rules.
 */
export function getPublishReadiness(values, slugOverride = '') {
  const effectiveSlug = trimStr(slugOverride || values?.slug).toLowerCase();
  const isAbout = effectiveSlug === 'about';
  const checklist = [];

  const requiredFields = ['title', 'introduction'];
  if (isAbout) {
    requiredFields.push('history', 'vision', 'mission', 'values');
  }

  for (const fieldKey of requiredFields) {
    checklist.push({
      id: `${fieldKey}.en`,
      fieldKey,
      langCode: 'en',
      satisfied: hasText(values?.[fieldKey]?.en),
    });
    checklist.push({
      id: `${fieldKey}.gu`,
      fieldKey,
      langCode: 'gu',
      satisfied: hasText(values?.[fieldKey]?.gu),
    });
  }

  const initiatives = Array.isArray(values?.initiatives)
    ? values.initiatives
    : [];
  initiatives.forEach((item, index) => {
    const labelSuffix = trimStr(item?.key) || `#${index + 1}`;
    checklist.push({
      id: `initiatives.${index}.title.en`,
      fieldKey: 'initiativeTitle',
      langCode: 'en',
      initiativeIndex: index,
      initiativeLabel: labelSuffix,
      satisfied: hasText(item?.title?.en),
    });
    checklist.push({
      id: `initiatives.${index}.title.gu`,
      fieldKey: 'initiativeTitle',
      langCode: 'gu',
      initiativeIndex: index,
      initiativeLabel: labelSuffix,
      satisfied: hasText(item?.title?.gu),
    });
    checklist.push({
      id: `initiatives.${index}.description.en`,
      fieldKey: 'initiativeDescription',
      langCode: 'en',
      initiativeIndex: index,
      initiativeLabel: labelSuffix,
      satisfied: hasText(item?.description?.en),
    });
    checklist.push({
      id: `initiatives.${index}.description.gu`,
      fieldKey: 'initiativeDescription',
      langCode: 'gu',
      initiativeIndex: index,
      initiativeLabel: labelSuffix,
      satisfied: hasText(item?.description?.gu),
    });
  });

  const missingItems = checklist.filter((entry) => !entry.satisfied);

  return {
    isReady: missingItems.length === 0,
    checklist,
    missingItems,
  };
}

function normalizeInitiativesForApi(initiatives = []) {
  return initiatives.map((item, index) => ({
    key: trimStr(item?.key),
    title: {
      en: trimStr(item?.title?.en),
      gu: trimStr(item?.title?.gu),
    },
    description: {
      en: trimStr(item?.description?.en),
      gu: trimStr(item?.description?.gu),
    },
    displayOrder: index,
  }));
}

export function buildCreatePagePayload(values) {
  const payload = {
    slug: trimStr(values?.slug).toLowerCase(),
    status: 'draft',
    title: {
      en: trimStr(values?.title?.en),
    },
  };

  const titleGu = trimStr(values?.title?.gu);
  if (titleGu) {
    payload.title.gu = titleGu;
  }

  for (const fieldKey of [
    'subtitle',
    'introduction',
    'history',
    'vision',
    'mission',
    'values',
  ]) {
    const enVal = trimStr(values?.[fieldKey]?.en);
    const guVal = trimStr(values?.[fieldKey]?.gu);
    if (enVal || guVal) {
      payload[fieldKey] = {};
      if (enVal) payload[fieldKey].en = enVal;
      if (guVal) payload[fieldKey].gu = guVal;
    }
  }

  const estEn = trimStr(values?.establishmentYear?.en);
  const estGu = trimStr(values?.establishmentYear?.gu);
  if (estEn || estGu) {
    payload.establishmentYear = {};
    if (estEn) payload.establishmentYear.en = estEn;
    if (estGu) payload.establishmentYear.gu = estGu;
  }

  if (Array.isArray(values?.initiatives) && values.initiatives.length > 0) {
    payload.initiatives = normalizeInitiativesForApi(values.initiatives);
  }

  return payload;
}

export function buildUpdatePagePayload(
  values,
  originalPage,
  { targetStatus } = {}
) {
  const updates = {};

  if (!originalPage) {
    return { hasChanges: false, payload: {} };
  }

  const systemLocked = isProtectedSystemPage(originalPage);
  const nextSlug = trimStr(values?.slug).toLowerCase();
  if (!systemLocked && nextSlug && nextSlug !== originalPage.slug) {
    updates.slug = nextSlug;
  }

  for (const fieldKey of BILINGUAL_TEXT_KEYS) {
    const nextEn = trimStr(values?.[fieldKey]?.en);
    const nextGu = trimStr(values?.[fieldKey]?.gu);
    const origEn = trimStr(originalPage?.[fieldKey]?.en);
    const origGu = trimStr(originalPage?.[fieldKey]?.gu);

    const patch = {};
    if (nextEn !== origEn) {
      patch.en = nextEn;
    }
    if (nextGu !== origGu) {
      patch.gu = nextGu;
    }
    if (Object.keys(patch).length > 0) {
      updates[fieldKey] = patch;
    }
  }

  const nextEstEn = trimStr(values?.establishmentYear?.en) || null;
  const nextEstGu = trimStr(values?.establishmentYear?.gu) || null;
  const origEstEn = trimStr(originalPage?.establishmentYear?.en) || null;
  const origEstGu = trimStr(originalPage?.establishmentYear?.gu) || null;

  const estPatch = {};
  if (nextEstEn !== origEstEn) {
    estPatch.en = nextEstEn;
  }
  if (nextEstGu !== origEstGu) {
    estPatch.gu = nextEstGu;
  }
  if (Object.keys(estPatch).length > 0) {
    updates.establishmentYear = estPatch;
  }

  const nextInitiatives = normalizeInitiativesForApi(values?.initiatives || []);
  const origInitiatives = normalizeInitiativesForApi(
    Array.isArray(originalPage?.initiatives)
      ? [...originalPage.initiatives].sort(
          (a, b) => (a?.displayOrder ?? 0) - (b?.displayOrder ?? 0)
        )
      : []
  );

  if (JSON.stringify(nextInitiatives) !== JSON.stringify(origInitiatives)) {
    updates.initiatives = nextInitiatives;
  }

  if (targetStatus && targetStatus !== originalPage.status) {
    updates.status = targetStatus;
  }

  const hasChanges = Object.keys(updates).length > 0;
  if (!hasChanges) {
    return { hasChanges: false, payload: {} };
  }

  return {
    hasChanges: true,
    payload: {
      expectedVersion:
        typeof originalPage.version === 'number' ? originalPage.version : 0,
      ...updates,
    },
  };
}
