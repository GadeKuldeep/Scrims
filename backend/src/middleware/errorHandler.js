export function errorHandler(err, req, res, next) {
  const isDev = process.env.NODE_ENV === 'development';
  const statusCode = err.statusCode || err.status || 500;

  if (isDev) {
    console.error('[Error Handler]', err);
  } else if (statusCode >= 500) {
    console.error(`[Error] ${req.method} ${req.url} - Status ${statusCode}: ${err.message}`);
  }

  // Sanitize internal error messages in production
  let clientMessage = err.message || 'Internal server error';
  if (statusCode >= 500 && !isDev) {
    clientMessage = 'Internal server error';
  } else if (/postgres|supabase|relation|column|foreign key|syntax error/i.test(clientMessage) && !isDev) {
    clientMessage = 'Database request failed';
  }

  res.status(statusCode).json({
    success: false,
    error: clientMessage,
    ...(isDev && { details: err.details || null, stack: err.stack })
  });
}
