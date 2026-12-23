export const json = (res, status, body) => res.status(status).json(body);

export function allow(req, res, methods) {
  if (methods.includes(req.method)) return true;
  res.setHeader('Allow', methods.join(', '));
  json(res, 405, { error: 'Method not allowed' });
  return false;
}

export function serverError(res, err, admin = false) {
  console.error(err);
  if (admin) {
    return json(res, 500, {
      error: 'Could not reach the database. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel, make sure supabase/schema.sql has been run in Supabase, then redeploy.',
    });
  }
  json(res, 500, { error: 'Something went wrong. Please try again.' });
}
