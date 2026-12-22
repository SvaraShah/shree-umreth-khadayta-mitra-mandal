/**
 * Phase 2 Contact Enquiry Service Boundary.
 * Live submission will connect to POST /api/enquiries once implemented in Phase 3+.
 * Until then, IS_ENQUIRY_API_ENABLED remains false so the UI never fakes a successful submit.
 */
export const IS_ENQUIRY_API_ENABLED = false;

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

  if (!values.fullName || !values.fullName.trim()) {
    errors.fullName = t('contact.errors.fullNameRequired');
  }

  if (!values.email || !values.email.trim()) {
    errors.email = t('contact.errors.emailRequired');
  } else if (!EMAIL_REGEX.test(values.email.trim())) {
    errors.email = t('contact.errors.emailInvalid');
  }

  if (values.phone && values.phone.trim()) {
    const digitsCount = values.phone.replace(/\D/g, '').length;
    if (!PHONE_REGEX.test(values.phone.trim()) || digitsCount < 7 || digitsCount > 15) {
      errors.phone = t('contact.errors.phoneInvalid');
    }
  }

  if (!values.subject || !values.subject.trim()) {
    errors.subject = t('contact.errors.subjectRequired');
  }

  if (!values.message || values.message.trim().length < 10) {
    errors.message = t('contact.errors.messageRequired');
  }

  return errors;
}
