import { isAdmin } from '../../lib/auth.js';
import { getAdminCreds } from '../../lib/session.js';
import { readAdminCredential, savePasswordRecord, matchesPassword, safeTextEqual } from '../../lib/admin-password.js';
import { allow, json, serverError } from '../../lib/http.js';

export default async function handler(req, res) {
  if (!allow(req, res, ['PATCH'])) return;
  res.setHeader('Cache-Control', 'no-store');
  if (!isAdmin(req)) return json(res, 401, { error: 'Please sign in again to update your password.' });
  try {
    const currentPassword = String(req.body?.currentPassword ?? '');
    const newPassword = String(req.body?.newPassword ?? '');
    const confirmation = String(req.body?.confirmation ?? '');
    if (!currentPassword || !newPassword || !confirmation) return json(res, 400, { error: 'Complete each password field.' });
    if (currentPassword.length > 256) return json(res, 400, { error: 'Check the current password and try again.' });
    if (newPassword.length < 10) return json(res, 400, { error: 'Choose a new password with at least 10 characters.' });
    if (newPassword.length > 256) return json(res, 400, { error: 'Choose a shorter new password.' });
    if (newPassword !== confirmation) return json(res, 400, { error: 'The new passwords do not match.' });

    const { available, record } = await readAdminCredential();
    if (!available) return json(res, 503, { error: 'Password changes are temporarily unavailable. Please contact the site administrator.' });
    const creds = getAdminCreds();
    const currentIsValid = record
      ? await matchesPassword(currentPassword, record)
      : safeTextEqual(currentPassword, creds.password);
    if (!currentIsValid) return json(res, 401, { error: 'The current password is not correct.' });
    if (currentPassword === newPassword) return json(res, 400, { error: 'Choose a new password that is different from the current one.' });

    const username = record?.username || creds.username;
    if (!username) return json(res, 503, { error: 'Password changes are temporarily unavailable. Please contact the site administrator.' });
    await savePasswordRecord(username, newPassword);
    return json(res, 200, { message: 'Your password has been changed.' });
  } catch (e) { serverError(res, e); }
}
