process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = '';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_ACCESS_SECRET =
  'test-only-access-secret-minimum-32-characters-long-123456';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_TTL_DAYS = '7';
process.env.PASSWORD_RESET_TTL_MINUTES = '30';
process.env.COOKIE_SAME_SITE = 'lax';
process.env.COOKIE_SECURE = 'false';
process.env.SMTP_HOST = 'smtp.test.local';
process.env.SMTP_PORT = '587';
process.env.SMTP_SECURE = 'false';
process.env.EMAIL_FROM = 'no-reply@test.mandal.local';
process.env.FRONTEND_RESET_URL = 'http://localhost:5173/admin/reset-password';
