export function sendSuccess(res, { statusCode = 200, message = 'Success', data = null } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendError(
  res,
  { statusCode = 500, message = 'Internal server error', data = null, error = null } = {}
) {
  const payload = {
    success: false,
    message,
  };

  if (data !== null) {
    payload.data = data;
  }

  if (error !== null) {
    payload.error = error;
  }

  return res.status(statusCode).json(payload);
}
