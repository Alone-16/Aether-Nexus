const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Request-ID',
  'Content-Type': 'application/json; charset=utf-8',
};

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

export function jsonResponse(
  payload: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, ...SECURITY_HEADERS, ...extraHeaders },
  });
}

export function successResponse<T>(data: T, requestId: string, status = 200): Response {
  return jsonResponse(
    {
      success: true,
      data,
      request_id: requestId,
    },
    status,
    { 'X-Request-ID': requestId }
  );
}

export function errorResponse(
  code: string,
  message: string,
  requestId: string,
  status = 400
): Response {
  return jsonResponse(
    {
      success: false,
      error: {
        code: code || 'BAD_REQUEST',
        message: message || 'An error occurred processing your request.',
      },
      request_id: requestId,
    },
    status,
    { 'X-Request-ID': requestId }
  );
}
