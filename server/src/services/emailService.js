import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

let customTransporter = null;

export function setEmailTransporter(transporter) {
  customTransporter = transporter;
}

export function resetEmailTransporter() {
  customTransporter = null;
}

export const SMTP_TIMEOUTS = Object.freeze({
  connectionTimeout: 10000,
  greetingTimeout: 10000,
  socketTimeout: 15000,
});

export function buildSmtpTransportConfig() {
  if (!env.smtp.host || !env.smtp.from) {
    throw new ApiError(
      503,
      'SMTP email service is not configured on the server.'
    );
  }

  const transportConfig = {
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    ...SMTP_TIMEOUTS,
  };

  if (env.smtp.user && env.smtp.pass) {
    transportConfig.auth = {
      user: env.smtp.user,
      pass: env.smtp.pass,
    };
  }

  return transportConfig;
}

function getTransporter() {
  if (customTransporter) {
    return customTransporter;
  }

  return nodemailer.createTransport(buildSmtpTransportConfig());
}

export function buildPasswordResetUrl(rawToken) {
  const base = env.frontendResetUrl.replace(/\/+$/, '');
  const url = new URL(base);
  url.searchParams.set('token', rawToken);
  return url.toString();
}

export function buildAdminSetupUrl(rawToken) {
  const base = env.frontendResetUrl.replace(/\/+$/, '');
  const url = new URL(base);
  url.searchParams.set('token', rawToken);
  url.searchParams.set('mode', 'setup');
  return url.toString();
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export async function sendPasswordResetEmail({
  toEmail,
  fullName,
  resetUrl,
  expiresInMinutes,
}) {
  const transporter = getTransporter();
  const recipientName = fullName || 'Administrator';
  const safeName = escapeHtml(recipientName);
  const safeUrl = escapeHtml(resetUrl);

  const subject =
    'Shree Umreth Khadayta Mitra Mandal — Admin Password Reset';

  const text = [
    `Hello ${recipientName},`,
    '',
    'A Super Admin has initiated a password reset for your Mandal Admin Portal account.',
    `Use the one-time link below within ${expiresInMinutes} minutes to set a new password:`,
    '',
    resetUrl,
    '',
    'If you did not expect this message, please contact your Super Admin immediately.',
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #292820; background-color: #F7F4EE; padding: 24px;">
      <div style="max-width: 560px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #8B7355; padding: 24px;">
        <h2 style="margin: 0 0 12px; font-family: Georgia, serif; color: #292820;">
          Shree Umreth Khadayta Mitra Mandal
        </h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">
          Hello ${safeName},
        </p>
        <p style="margin: 0 0 16px; line-height: 1.5;">
          A Super Admin has initiated a password reset for your Admin Portal account.
          This one-time link expires in <strong>${expiresInMinutes} minutes</strong>.
        </p>
        <p style="margin: 20px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #8B7355; color: #F7F4EE; text-decoration: none; padding: 10px 18px; font-weight: 600;">
            Reset Admin Password
          </a>
        </p>
        <p style="margin: 16px 0 0; font-size: 12px; color: #57534A;">
          If you did not expect this reset, please contact your Super Admin immediately.
        </p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: env.smtp.from || 'no-reply@mandal.local',
      to: toEmail,
      subject,
      text,
      html,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      502,
      'Failed to deliver password reset email via SMTP.'
    );
  }
}

export async function sendAdminSetupEmail({
  toEmail,
  fullName,
  setupUrl,
  expiresInHours,
}) {
  const transporter = getTransporter();
  const recipientName = fullName || 'Administrator';
  const safeName = escapeHtml(recipientName);
  const safeUrl = escapeHtml(setupUrl);

  const subject =
    'Shree Umreth Khadayta Mitra Mandal — Admin Account Setup';

  const text = [
    `Hello ${recipientName},`,
    '',
    'A Super Admin has created an Admin Portal account for you at Shree Umreth Khadayta Mitra Mandal.',
    `Use the one-time setup link below within ${expiresInHours} hours to choose your password and activate access:`,
    '',
    setupUrl,
    '',
    'If you did not expect this invitation, please contact your Super Admin.',
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #292820; background-color: #F7F4EE; padding: 24px;">
      <div style="max-width: 560px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #8B7355; padding: 24px;">
        <h2 style="margin: 0 0 12px; font-family: Georgia, serif; color: #292820;">
          Shree Umreth Khadayta Mitra Mandal
        </h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">
          Hello ${safeName},
        </p>
        <p style="margin: 0 0 16px; line-height: 1.5;">
          An Admin Portal account has been created for you.
          This one-time setup link expires in <strong>${expiresInHours} hours</strong>.
        </p>
        <p style="margin: 20px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #8B7355; color: #F7F4EE; text-decoration: none; padding: 10px 18px; font-weight: 600;">
            Set Up Admin Password
          </a>
        </p>
        <p style="margin: 16px 0 0; font-size: 12px; color: #57534A;">
          If you did not expect this invitation, please contact your Super Admin.
        </p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: env.smtp.from || 'no-reply@mandal.local',
      to: toEmail,
      subject,
      text,
      html,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      502,
      'Failed to deliver administrator setup email via SMTP.'
    );
  }
}
