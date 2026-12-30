import { apiClient } from './api.js';

/**
 * Contact Enquiry Service connected to POST /api/enquiries.
 */
export const IS_ENQUIRY_API_ENABLED = true;

export const INITIAL_ENQUIRY_VALUES = {
  fullName: '',
  email: '',
  phone: '',
  subject: '',
  message: '',
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

export function validateEnquiryForm(values, t) {
  const errors = {};
  const fullName = values.fullName ? values.fullName.trim() : '';
  const email = values.email ? values.email.trim() : '';
  const phone = values.phone ? values.phone.trim() : '';
  const subject = values.subject ? values.subject.trim() : '';
  const message = values.message ? values.message.trim() : '';

  if (fullName.length < 2) {
    errors.fullName = t('contact.errors.fullNameRequired');
  } else if (fullName.length > 120) {
    errors.fullName = t('contact.errors.fullNameMax');
  }

  if (!email) {
    errors.email = t('contact.errors.emailRequired');
  } else if (!EMAIL_REGEX.test(email) || email.length > 254) {
    errors.email = t('contact.errors.emailInvalid');
  }

  if (phone) {
    const digitsCount = phone.replace(/\D/g, '').length;
    if (!PHONE_REGEX.test(phone) || digitsCount < 7 || digitsCount > 15) {
      errors.phone = t('contact.errors.phoneInvalid');
    }
  }

  if (subject.length < 2) {
    errors.subject = t('contact.errors.subjectRequired');
  } else if (subject.length > 200) {
    errors.subject = t('contact.errors.subjectMax');
  }

  if (message.length < 10) {
    errors.message = t('contact.errors.messageRequired');
  } else if (message.length > 3000) {
    errors.message = t('contact.errors.messageMax');
  }

  return errors;
}

export async function submitEnquiry(values) {
  const payload = {
    fullName: values.fullName.trim(),
    email: values.email.trim().toLowerCase(),
    phone: values.phone ? values.phone.trim() : '',
    subject: values.subject.trim(),
    message: values.message.trim(),
  };

  const response = await apiClient.post('/enquiries', payload);
  return response.data;
}

/**
 * Admin Enquiry listing service connected to GET /api/enquiries (requires enquiries:read).
 */
export async function fetchAdminEnquiries(
  { page = 1, limit = 5, sortBy = 'createdAt', sortOrder = 'desc' } = {},
  { signal } = {}
) {
  const response = await apiClient.get('/enquiries', {
    params: { page, limit, sortBy, sortOrder },
    _allowAuthRefresh: true,
    signal,
  });
  return response.data;
}
