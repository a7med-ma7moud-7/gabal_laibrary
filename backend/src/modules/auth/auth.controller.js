import { sendSuccess } from '../../utils/apiResponse.js';
import { getRefreshCookieOptions, REFRESH_COOKIE_NAME } from '../../utils/token.js';
import { loginUser, logoutUser, refreshUserSession } from './auth.service.js';

export async function login(req, res, next) {
  try {
    const { user, accessToken, refreshToken } = await loginUser(req.body, req);

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login successful',
      data: {
        user,
        accessToken,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const { user, accessToken, refreshToken } = await refreshUserSession(rawRefreshToken, req);

    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Session refreshed',
      data: {
        user,
        accessToken,
      },
    });
  } catch (error) {
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: getRefreshCookieOptions().secure,
      sameSite: getRefreshCookieOptions().sameSite,
      path: '/api/auth',
    });
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await logoutUser(rawRefreshToken, req);

    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: getRefreshCookieOptions().secure,
      sameSite: getRefreshCookieOptions().sameSite,
      path: '/api/auth',
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logged out successfully',
      data: null,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMe(req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Authenticated user profile',
    data: {
      user: req.user,
    },
  });
}
