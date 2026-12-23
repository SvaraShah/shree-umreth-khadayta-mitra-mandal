import {
  changeAdminPassword,
  completeAdminPasswordReset,
  completeAdminPasswordSetup,
  getRefreshCookieClearOptions,
  getRefreshCookieOptions,
  initiateAdminPasswordReset,
  loginAdmin,
  logoutAdmin,
  REFRESH_COOKIE_NAME,
  refreshAdminSession,
  serializeAdmin,
} from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await loginAdmin({
    email,
    password,
    ipAddress: req.ip,
    userAgent: req.get('user-agent') || '',
  });

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getRefreshCookieOptions(result.refreshExpiresAt)
  );

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: {
      accessToken: result.accessToken,
      admin: result.admin,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  try {
    const result = await refreshAdminSession({
      rawRefreshToken,
      ipAddress: req.ip,
      userAgent: req.get('user-agent') || '',
    });

    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions(result.refreshExpiresAt)
    );

    res.status(200).json({
      success: true,
      message: 'Session refreshed.',
      data: {
        accessToken: result.accessToken,
        admin: result.admin,
      },
    });
  } catch (error) {
    res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieClearOptions());
    throw error;
  }
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || null;

  await logoutAdmin({
    rawRefreshToken,
    actorAdmin: req.admin || null,
    ipAddress: req.ip,
  });

  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieClearOptions());

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

export const getCurrentAdmin = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      admin: serializeAdmin(req.admin),
    },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  await changeAdminPassword({
    adminId: req.admin._id,
    currentPassword,
    newPassword,
    ipAddress: req.ip,
  });

  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieClearOptions());

  res.status(200).json({
    success: true,
    message: 'Password updated successfully. Please log in again.',
  });
});

export const initiatePasswordReset = asyncHandler(async (req, res) => {
  await initiateAdminPasswordReset({
    targetAdminId: req.params.id,
    actorAdmin: req.admin,
    ipAddress: req.ip,
  });

  res.status(200).json({
    success: true,
    message: 'Password reset instructions sent via email.',
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;

  await completeAdminPasswordReset({
    token,
    newPassword,
    ipAddress: req.ip,
  });

  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieClearOptions());

  res.status(200).json({
    success: true,
    message: 'Password has been reset successfully.',
  });
});

export const setupPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;

  const admin = await completeAdminPasswordSetup({
    token,
    newPassword,
    ipAddress: req.ip,
  });

  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieClearOptions());

  res.status(200).json({
    success: true,
    message: 'Password setup completed. You may now log in.',
    data: {
      admin,
    },
  });
});
