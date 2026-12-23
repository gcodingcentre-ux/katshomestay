export const json = (res, status, body) => res.status(status).json(body);

export function allow(req, res, methods) {
  if (methods.includes(req.method)) return true;
  res.setHeader('Allow', methods.join(', '));
  json(res, 405, { error: 'Method not allowed' });
  return false;
}

export function serverError(res, err) {
  console.error(err);
  json(res, 500, { error: 'Something went wrong. Please try again.' });
}
