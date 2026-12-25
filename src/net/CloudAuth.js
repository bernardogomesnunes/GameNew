import { CLOUD, isCloudConfigured, ownAuthUrl } from './cloudConfig.js';
import { isOurBug, keepTrying } from './retry.js';
import { captchaOptions } from './turnstile.js';

/**
 * Sign-in, and nothing else.
 *
 * The reason this exists at all: a browser cannot safely talk to Postgres
 * without a verifiable identity. Row-level security has to key off *something*,
 * and a device id the client makes up is not a something — anyone who guessed
 * or copied one would read another player's worlds, with no way to revoke it.
 * So cloud sync is gated on a real account, and playing without one stays
 * entirely local.
 *
 * Built on Neon's Managed Better Auth. The JWT that authorises Data API calls
 * is read off the `set-auth-jwt` header Managed Better Auth attaches to every
 * successful session check, not fetched by calling a dedicated method — see
 * accessToken for why the method the SDK documents for that
 * (`auth.token()`) turned out not to be safe to call in this app's own flow,
 * after two earlier, wrong method names were tried and fixed in turn.
 *
 * The SDK is loaded lazily, on first sight of the menu. A player who never
 * signs in never downloads it, which matters more here than in a typical app
 * because the first thing this page has to do is render a world.
 */
// Tokens expire in 15 minutes (docs/auth/guides/plugins/jwt.md). Refreshed a
// couple of minutes early rather than exactly at the deadline, so a request
// that starts just before expiry does not lose the race against the clock.
const JWT_LIFETIME_MS = 15 * 60_000;
const JWT_REFRESH_MARGIN_MS = 2 * 60_000;
const RESET_FLAG = 'duilt.revokeAfterReset';

/** Where the reset email's link lands: this page, flagged so the game opens the reset step. */
function defaultResetUrl() {
  return `${globalThis.location?.origin ?? ''}/?reset=1`;
}

function remember(key, value) {
  try { value == null ? globalThis.localStorage?.removeItem(key) : globalThis.localStorage?.setItem(key, value); } catch { /* private window */ }
}
function recall(key) {
  try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; }
}

export class CloudAuth {
  constructor(bus) {
    this.bus = bus;
    this.client = null;
    this.user = null;
    this.ready = false;
    // The Data API JWT, captured off a session response header — see
    // accessToken for why it is not simply fetched fresh each time.
    this.jwt = null;
    this.jwtAt = 0;
  }

  get configured() {
    return isCloudConfigured();
  }

  async load() {
    if (this.client) return this.client;
    if (!this.configured) throw new Error('Cloud sync is not configured for this build.');
    const { createClient } = await import('@neondatabase/neon-js');
    // One URL derives both the auth service and the Data API. A deployed game
    // reaches the auth service through its own address (see ownAuthUrl).
    const url = ownAuthUrl();
    this.client = createClient(CLOUD.neonUrl, url ? { auth: { url } } : undefined);
    return this.client;
  }

  /**
   * Picks up an existing session. Deferred until the menu is first opened.
   * Never throws: being offline is not an error here.
   */
  async restore() {
    if (this.ready) return this.user;
    if (!this.configured) return null;
    // Asked for by the worlds list and the start-up at the same moment: one
    // session check, both waiting on it.
    this.restoring ??= (async () => {
      // PLAY-1 (owner, 22 November): a session check that failed read as
      // "signed out", and the worlds list came up empty with no word why.
      // A refusal (401, 403, no session) is signed out. Anything else is
      // "could not check", kept in checkError so the list can say so.
      this.checkError = null;
      try {
        const client = await this.load();
        const result = await this.checkSession(client);
        if (result?.error && !isRefusal(result.error)) throw result.error;
        this.user = userFrom(result);
      } catch (err) {
        this.user = null;
        if (!isRefusal(err)) this.checkError = failure(err, '/auth/get-session');
      }
      this.ready = true;
      this.bus?.emit('cloud:auth', { user: this.summary() });
      return this.user;
    })();
    return this.restoring;
  }

  /**
   * A session check that also catches the JWT riding along on it.
   *
   * See accessToken for why this is the only place the JWT is captured from.
   * `onSuccess` fires whenever `getSession` actually resolves, which includes
   * a response this SDK version serves from its own local cache rather than
   * the network — that fabricated response carries no headers at all, so the
   * capture here is a no-op on a cache hit rather than wrong; this.jwt just
   * keeps whatever it already had.
   *
   * `fresh` is how a caller says that a cache hit is exactly the failure
   * mode it cannot afford — accessToken's deliberate refresh, once the
   * captured JWT is old enough to replace. `disableCookieCache` is Better
   * Auth's own documented escape hatch past that same cache (both the
   * client's and, per its server route, a cookie-backed one), so this is a
   * real round trip that comes back with a genuinely new header rather than
   * risking another silent no-op that leaves this.jwt exactly as stale as
   * it was.
   */
  async checkSession(client, { fresh = false } = {}) {
    return client.auth.getSession({
      query: fresh ? { disableCookieCache: true } : undefined,
      fetchOptions: { onSuccess: this.captureJwt },
    });
  }

  /** Asks the sign-in service again, after a check that could not answer. */
  async recheck() {
    this.ready = false;
    this.restoring = null;
    return this.restore();
  }

  async signIn(email, password, captchaToken = '') {
    const client = await this.load();
    // Whoever was signed in before: their token must never answer for this one.
    this.forgetToken();
    // Caught here too, not only on getSession: signing in is itself a fresh
    // trip to the server, and Managed Better Auth attaches the same header
    // to it — capturing it now means the very first accessToken() call after
    // signing in already has a token, rather than needing a round trip of
    // its own to go and ask for one.
    const result = await client.auth.signIn.email({ email, password }, { onSuccess: this.captureJwt, ...captchaOptions(captchaToken) }).catch((err) => {
      // Never confirmed: the server has emailed a code (verify_email_on_sign_in).
      if (isUnconfirmed(err)) throw needsCode(email);
      return rethrowReadable(err);
    });
    if (isUnconfirmed(result?.error)) throw needsCode(email);
    this.user = unwrapUser(result);
    this.ready = true;
    await this.finishPendingReset();
    this.bus?.emit('cloud:auth', { user: this.summary() });
    return this.user;
  }

  async signUp(email, password, captchaToken = '') {
    const client = await this.load();
    // Whoever was signed in before: their token must never answer for this one.
    this.forgetToken();
    // Better Auth wants a display name; the local part of the email is a
    // reasonable default and keeps the form to two fields.
    const name = email.split('@')[0] || 'Builder';
    const result = await client.auth.signUp.email({ email, password, name }, { onSuccess: this.captureJwt, ...captchaOptions(captchaToken) }).catch(rethrowReadable);
    // With confirmation required, the account is made but not signed in: a
    // code is on its way to the email, and the session comes with the code.
    const user = unwrapUser(result);
    if (!hasSession(result)) throw needsCode(email);
    this.user = user;
    this.ready = true;
    this.bus?.emit('cloud:auth', { user: this.summary() });
    return this.user;
  }

  /**
   * Confirms the email with the 6-digit code it was sent. The server signs
   * you in with it (auto_sign_in_after_verification); returns the user, or
   * null when it confirmed but did not sign in, so the caller signs in.
   */
  async verifyCode(email, otp) {
    const client = await this.load();
    // Whoever was signed in before: their token must never answer for this one.
    this.forgetToken();
    const result = await client.auth.emailOtp.verifyEmail({ email, otp: String(otp).trim() }, { onSuccess: this.captureJwt })
      .catch(rethrowReadable);
    if (result?.error) throw new Error(readableAuthError(result.error));
    const user = userFrom(result);
    if (!user || !hasSession(result)) return null;
    this.user = user;
    this.ready = true;
    this.bus?.emit('cloud:auth', { user: this.summary() });
    return this.user;
  }

  /** Sends a new code to `email`. */
  async resendCode(email) {
    const client = await this.load();
    const result = await client.auth.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })
      .catch(rethrowReadable);
    if (result?.error) throw new Error(readableAuthError(result.error));
  }

  // ---- forgotten password (ACCT-2) ------------------------------------------

  /**
   * Asks for a reset email. Better Auth answers the same whether or not the
   * email has an account, so this never says which. The link in the email
   * lands on `redirectTo` with `?token=...` (or `?error=INVALID_TOKEN`).
   */
  async requestPasswordReset(email, redirectTo = defaultResetUrl()) {
    const client = await this.load();
    const result = await client.auth.requestPasswordReset({ email, redirectTo }).catch(rethrowReadable);
    if (result?.error) throw new Error(readableAuthError(result.error));
  }

  /**
   * Sets the new password from the emailed token. Neon's
   * `revoke_sessions_on_password_reset` is off and is the owner's setting
   * (ACCT-2), so the game revokes the other sessions itself: the flag set here
   * makes the next sign-in with the new password call revokeOtherSessions.
   */
  async resetPassword(token, newPassword) {
    const client = await this.load();
    const result = await client.auth.resetPassword({ token, newPassword }).catch(rethrowReadable);
    if (result?.error) throw new Error(readableResetError(result.error));
    remember(RESET_FLAG, '1');
    return true;
  }

  /** After a reset, the first sign-in signs every other device out. Never throws. */
  async finishPendingReset() {
    if (recall(RESET_FLAG) !== '1') return;
    try {
      await this.revokeOtherSessions();
      remember(RESET_FLAG, null);
    } catch (err) {
      console.error('[duilt] could not revoke other sessions after reset', err);
    }
  }

  // ---- sessions (ACCT-10) ---------------------------------------------------

  /** Every active session of this account, newest activity first, this one marked. */
  async listSessions() {
    const client = await this.load();
    const [list, current] = await Promise.all([
      client.auth.listSessions().catch(rethrowReadable),
      client.auth.getSession({ query: { disableCookieCache: true } }).catch(() => null),
    ]);
    if (list?.error) throw new Error(readableAuthError(list.error));
    const rows = list?.data ?? (Array.isArray(list) ? list : []);
    const here = current?.data?.session ?? current?.session ?? null;
    return rows
      .map((s) => ({
        id: s.id,
        token: s.token,
        device: describeDevice(s.userAgent),
        lastActive: s.updatedAt ?? s.createdAt ?? null,
        current: Boolean(here && (s.token === here.token || s.id === here.id)),
      }))
      .sort((a, b) => Number(b.current) - Number(a.current) || new Date(b.lastActive) - new Date(a.lastActive));
  }

  /** Signs one other device out. */
  async revokeSession(token) {
    const client = await this.load();
    const result = await client.auth.revokeSession({ token }).catch(rethrowReadable);
    if (result?.error) throw new Error(readableAuthError(result.error));
  }

  /** Signs every device out except this one. */
  async revokeOtherSessions() {
    const client = await this.load();
    const result = await client.auth.revokeOtherSessions().catch(rethrowReadable);
    if (result?.error) throw new Error(readableAuthError(result.error));
  }

  /** Signs every device out, this one included. */
  async revokeAllSessions() {
    const client = await this.load();
    const result = await client.auth.revokeSessions().catch(rethrowReadable);
    if (result?.error) throw new Error(readableAuthError(result.error));
    this.user = null;
    this.forgetToken();
    this.bus?.emit('cloud:auth', { user: null });
  }

  /**
   * ACCT-5: asks Neon Auth to delete this sign-in (Better Auth `deleteUser`).
   *
   * Better Auth answers 404 when the server has not turned the feature on
   * (`user.deleteUser.enabled`), and 403 when the session is older than its
   * freshness window and no password came with the request. Both are named
   * on the thrown error as `reason` so the panel can say the right thing:
   *   'unavailable'    the Neon Auth service has not enabled deleting users
   *   'needs-password' send the password and ask again
   *   'wrong-password' the password was refused
   * Success signs this device out locally, the way revokeAllSessions does.
   */
  async deleteAccount(password = '') {
    const client = await this.load();
    if (typeof client.auth.deleteUser !== 'function') {
      throw Object.assign(new Error('This sign-in service cannot delete accounts from the game.'), { reason: 'unavailable' });
    }
    const classify = (error) => {
      const status = Number(error?.status ?? error?.statusCode ?? 0);
      const hay = `${error?.code ?? ''} ${error?.message ?? ''}`.toUpperCase();
      const reason = status === 404 ? 'unavailable'
        : /INVALID_PASSWORD|INVALID PASSWORD/.test(hay) ? 'wrong-password'
          : status === 403 || /FRESH|REAUTH|SESSION_EXPIRED|SESSION EXPIRED/.test(hay) ? 'needs-password'
            : null;
      const message = reason === 'unavailable' ? 'This sign-in service does not allow deleting accounts from the game.'
        : reason === 'wrong-password' ? 'That password is not right.'
          : reason === 'needs-password' ? 'For safety, type your password to finish.'
            : readableAuthError(error);
      return Object.assign(new Error(message), { reason, status, cause: error });
    };
    let result;
    try { result = await client.auth.deleteUser(password ? { password } : {}); } catch (err) { throw classify(err); }
    if (result?.error) throw classify(result.error);
    this.user = null;
    this.forgetToken();
    this.bus?.emit('cloud:auth', { user: null });
  }

  async signOut() {
    if (this.client) await this.client.auth.signOut().catch(() => {});
    this.user = null;
    // A JWT left over from whoever was signed in before must never answer
    // for whoever signs in next.
    this.forgetToken();
    this.bus?.emit('cloud:auth', { user: null });
  }

  forgetToken() {
    this.jwt = null;
    this.jwtAt = 0;
  }

  /** Bound once so it can be handed to the SDK as a plain callback. */
  captureJwt = (ctx) => {
    const jwt = ctx.response.headers.get('set-auth-jwt');
    if (jwt) { this.jwt = jwt; this.jwtAt = Date.now(); }
  };

  /**
   * Short-lived JWT for the Data API.
   *
   * Three names have lived on this method, and the first two were both wrong
   * in the same way: `auth` is a Proxy that turns *any* property you touch
   * into an HTTP call on the matching route, so `auth.getJWTToken()` — a name
   * that does not appear anywhere in Neon's SDK, its source, or its docs —
   * still "worked" in the sense that it compiled, ran, and asked the server
   * for `/auth/get-jwt-token`. That route does not exist. It 404s, on every
   * request, on every device, which is the entire reason one account ever
   * showed different worlds on a phone and a desktop: signing in succeeded,
   * and every world upload failed on the very next line. Nothing about
   * calling it looked wrong — `typeof` reports "function" whether or not the
   * name means anything to the server, because the proxy manufactures a
   * callable for *any* name — and every test written against this file's own
   * invented stub passed the whole time, because the stub answered to the
   * made-up name too.
   *
   * The documented fix is `auth.token()` (docs/auth/guides/plugins/jwt.md;
   * confirmed against the SDK's own source too — `jwtClient()` is a real
   * entry in the adapter's plugin list, wired to a real route). That part is
   * true and stays true. What is not safe is calling it the way this method
   * needs to: once `getSession()` has run even once — which it always has,
   * `restore()` runs it at boot — this SDK version's own client-side session
   * cache intercepts `auth.token()` before it reaches the network and hands
   * back the *cached session response* instead, silently, with no error and
   * no request. A session response has no `.token` field at the position a
   * JWT would be — only `.session.token`, Better Auth's own opaque session
   * identifier, a completely different and unrelated value that the Data
   * API's JWKS check would simply reject — so reading it back as if it were
   * the JWT resolves to nothing, over and over, for as long as the app stays
   * open. Confirmed by calling `getSession()` then `token()` back to back,
   * against a controlled stand-in server, with nothing else running: the
   * second call never touches the network at all.
   *
   * So the JWT is not fetched by calling a dedicated method here. It is read
   * off the `set-auth-jwt` response header Managed Better Auth attaches to
   * every session check that reaches the network — see checkSession — which
   * is the alternative the same docs page describes for exactly this
   * situation, cached here for its known ~15-minute lifetime, and only
   * refreshed by asking for the session again, never by calling `auth.token()`.
   */
  async accessToken() {
    if (!this.client || !this.user) return null;
    // Owner, 18 November: a new account's worlds screen showed the previous
    // account's worlds. A token whose subject is somebody else is dropped.
    if (this.jwt && !tokenIsFor(this.jwt, this.user.id)) this.forgetToken();
    if (this.jwt && Date.now() - this.jwtAt < JWT_LIFETIME_MS - JWT_REFRESH_MARGIN_MS) {
      return this.jwt;
    }
    try {
      // A fresh session check, not `restore()`'s cached one — this only runs
      // when the captured JWT is missing or old enough to need replacing, so
      // it is rare, and the whole point is to reach the network and see the
      // header again. `fresh: true` is what makes that true rather than
      // merely intended — see checkSession.
      await keepTrying(() => this.checkSession(this.client, { fresh: true }));
    } catch (err) {
      console.error('[duilt] session refresh failed', err);
      throw failure(err, '/auth/get-session');
    }
    if (this.jwt && !tokenIsFor(this.jwt, this.user.id)) this.forgetToken();
    if (this.jwt) return this.jwt;
    // The session check succeeded but no header came with it — signed out
    // server-side, most likely, since that is the one case Managed Better
    // Auth would answer 200 to a session check without a token attached.
    throw failure(Object.assign(new Error('No token in the session response'), { status: 401 }), '/auth/get-session');
  }

  /**
   * Throws away the cached JWT so the next accessToken() call is forced past
   * whatever handed out the one that just got rejected — a device clock that
   * disagrees with the server about whether 13 minutes have passed, or a
   * session check that resolved from cache instead of the network (see
   * checkSession). Called by NeonTransport when the Data API turns down a
   * token this client still thought had time left on it, so one bad
   * response gets exactly one clean retry instead of being handed back
   * unchanged on every save until the tab reloads.
   */
  invalidateToken() {
    this.jwt = null;
    this.jwtAt = 0;
  }

  summary() {
    if (!this.user) return null;
    return { id: this.user.id, email: this.user.email, name: this.user.name };
  }
}

/**
 * Better Auth reports failures in the payload rather than by throwing, and
 * nests the user differently across calls, so both shapes are normalised here
 * instead of at every call site.
 */
function unwrapUser(result) {
  if (result?.error) throw new Error(readableAuthError(result.error));
  const user = userFrom(result);
  if (!user) throw new Error('Signed in, but no account came back. Try again.');
  return user;
}

/**
 * Whether a JWT was issued to `userId`. Its subject is read without checking
 * the signature: the Data API checks that. This only stops the game sending
 * the wrong account's token. An unreadable token counts as not theirs.
 */
export function tokenIsFor(jwt, userId) {
  try {
    const part = String(jwt).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(part + '='.repeat((4 - (part.length % 4)) % 4)));
    return String(json.sub) === String(userId);
  } catch {
    return false;
  }
}

/** An error that means: the email was never confirmed. */
function isUnconfirmed(err) {
  const hay = `${err?.code ?? ''} ${err?.message ?? ''}`.toUpperCase();
  return hay.includes('EMAIL_NOT_VERIFIED') || hay.includes('EMAIL_NOT_CONFIRMED') || hay.includes('EMAIL VERIFICATION REQUIRED');
}

/** Thrown when the next step is typing the code sent to `email`. */
export function needsCode(email) {
  return Object.assign(new Error(`We sent a 6-digit code to ${email}.`), { needsCode: true, email });
}

/** Whether a sign-up or code answer came with a session (signed in) or not. */
export function hasSession(result) {
  const data = result?.data ?? result;
  return Boolean(data?.token || data?.session);
}

/** The service said no (signed out, expired). Not a failure to answer. */
function isRefusal(err) {
  const status = err?.status ?? err?.body?.status;
  return status === 401 || status === 403;
}

function userFrom(result) {
  const data = result?.data ?? result;
  const user = data?.user ?? (data?.id ? data : null);
  if (!user?.id) return null;
  return { id: user.id, email: user.email ?? null, name: user.name ?? null };
}

/**
 * What to say when the sign-in service will not hand out a token.
 *
 * Every line here used to end "your worlds are safe on this device", which was
 * true when the game kept a local copy and became a lie the day worlds moved
 * to the account and local saving was deleted. Telling somebody their work is
 * somewhere it is not is worse than telling them nothing.
 *
 * The truth is the other way round and is still reassuring: what you made is
 * on your account, which is the one place it cannot be lost by this device
 * failing to reach it. The hostname is gone too — it named an internal machine
 * nobody can do anything about, and the raw error is still in the console for
 * whoever can.
 */
/**
 * The technical version, kept alongside the readable one.
 *
 * A player does not want this and should never have to read it. But when the
 * only report anybody can make is a photograph of a phone, "could not reach
 * your account" is the end of the investigation: it is the same sentence for a
 * sleeping database, a route that answers 500, and a reply the browser threw
 * away. Those need completely different fixes, and one line on the screen is
 * the difference between knowing which and guessing.
 *
 * Folded away behind a tap, so it costs nothing to anybody who is not chasing
 * a bug.
 */
export function describeFailure(err, route = null) {
  const status = err?.status ?? err?.body?.status;
  const name = err?.name || 'Error';
  const message = redact(String(err?.message ?? '')).slice(0, 200);
  const where = route ? ` ${route}` : '';
  // Our own bug reads exactly like a dead network — no status, a TypeError —
  // and saying "no reply" about it cost days of looking at the wrong end of
  // the wire. Name it for what it is.
  if (isOurBug(err)) return `${name}${where} — a bug in the game (${message})`;
  // Otherwise no status means the browser never got a usable reply: refused,
  // cut off, or an answer it would not let the page see.
  if (status == null) return `${name}${where} — no reply (${message || 'request did not complete'})`;
  return `${name} ${status}${where} — ${message}`;
}

/**
 * Takes anything token-shaped out of a message before it goes on the screen.
 *
 * The whole point of this line is that somebody photographs it and sends it to
 * somebody else. A JWT that wandered into an error message would ride along,
 * and a JWT is a key to the account — so the one place it must never appear is
 * the one place this text is designed to end up.
 */
function redact(text) {
  return text
    // A JWT, which is what the failing call is asking for in the first place.
    .replace(/\beyJ[A-Za-z0-9_-]{4,}(?:\.[A-Za-z0-9_-]+){1,2}/g, '[token]')
    // A password is never diagnostic, so the value goes whatever it looks like.
    .replace(/\b(password)\b\s*[=:]?\s*\S+/gi, '$1 [hidden]')
    // Anything else long and opaque — a session id, a key. No English word runs
    // to 24 characters, so this leaves real sentences alone.
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, '[redacted]');
}

/** Ties the technical line to the readable one, so both travel together. */
export function failure(err, route) {
  const readable = new Error(readableTokenError(err));
  readable.detail = describeFailure(err, route);
  readable.cause = err;
  return readable;
}

export function readableTokenError(err) {
  const status = err?.status ?? err?.body?.status;
  // Ours, not the network's. Saying "could not reach your account" for a bug
  // in this code sends the player to check their wifi over and over while the
  // account sits there answering perfectly — which is what happened, for days.
  if (isOurBug(err)) {
    return 'Something in the game itself went wrong, not your connection.'
      + ' Nothing is lost — this one is ours to fix.';
  }
  if (status === 401 || status === 403) return 'Your session has expired — sign in again.';
  if (status === 404) {
    return 'The sign-in service does not recognise this app. Nothing you have made is lost,'
      + ' but it cannot be opened until this is fixed.';
  }
  if (status >= 500) {
    return 'The sign-in service is having a moment. Nothing is lost — give it a minute and try again.';
  }
  return 'Could not reach your account just now. Nothing is lost: your worlds are kept on the'
    + ' account, so they are waiting whenever it answers.';
}

/**
 * The auth SDK throws on a refused sign-in (a 401 comes back as an error, not
 * in the payload), so its words reach the panel unless they are caught here.
 */
function rethrowReadable(err) {
  throw Object.assign(new Error(readableAuthError(err)), { status: err?.status, cause: err });
}

export function readableAuthError(error) {
  const code = String(error?.code || '');
  const message = String(error?.message || '');
  const status = Number(error?.status ?? error?.statusCode ?? 0);
  const hay = `${code} ${message}`.toUpperCase();
  if (hay.includes('TOO_MANY_ATTEMPTS') || hay.includes('TOO MANY ATTEMPTS')) return 'Too many wrong codes. Send a new one.';
  if (status === 429 || hay.includes('RATE_LIMIT') || hay.includes('TOO MANY')) {
    return 'Too many tries. Wait a minute, then try again.';
  }
  if (error instanceof TypeError || /FAILED TO FETCH|NETWORKERROR|LOAD FAILED/.test(hay)) {
    return 'Could not reach the sign-in server. Check your connection and try again.';
  }
  if (hay.includes('INVALID_OTP') || hay.includes('INVALID OTP')) return 'That code is not right. Check the email and type it again.';
  if (hay.includes('OTP_EXPIRED') || hay.includes('OTP EXPIRED')) return 'That code has expired. Send a new one.';
  if (hay.includes('INVALID_CREDENTIALS') || hay.includes('INVALID EMAIL OR PASSWORD') || (status === 401 && !hay.includes('SESSION'))) {
    return 'Wrong email or password. Check both and try again.';
  }
  if (status >= 500) return 'The sign-in server is having trouble. Try again in a minute.';
  if (hay.includes('INVALID_EMAIL_OR_PASSWORD') || hay.includes('INVALID_PASSWORD')) {
    return 'Wrong email or password. Check both and try again.';
  }
  if (hay.includes('USER_ALREADY_EXISTS') || hay.includes('EXISTING')) {
    return 'There is already an account with that email — sign in instead.';
  }
  if (hay.includes('PASSWORD_TOO_SHORT') || hay.includes('PASSWORD')) {
    return 'Pick a longer password (at least 8 characters).';
  }
  if (hay.includes('INVALID_EMAIL')) return 'That does not look like an email address.';
  return message || 'Could not sign in. Try again.';
}

/** The reset link was refused: say whether the link or the password is the trouble. */
export function readableResetError(error) {
  const hay = `${error?.code ?? ''} ${error?.message ?? ''}`.toUpperCase();
  if (hay.includes('INVALID_TOKEN') || hay.includes('INVALID TOKEN') || hay.includes('EXPIRED')) {
    return 'That reset link has expired or was already used. Ask for a new one.';
  }
  if (hay.includes('PASSWORD_TOO_SHORT') || hay.includes('TOO SHORT')) return 'Pick a longer password (at least 8 characters).';
  if (hay.includes('PASSWORD_TOO_LONG') || hay.includes('TOO LONG')) return 'That password is too long.';
  return readableAuthError(error);
}

/** "Chrome on Android" from a user-agent string. Unknown strings read "Unknown device". */
export function describeDevice(ua) {
  const s = String(ua ?? '');
  if (!s) return 'Unknown device';
  const os = /iPhone/.test(s) ? 'iPhone' : /iPad/.test(s) ? 'iPad' : /Android/.test(s) ? 'Android'
    : /Windows/.test(s) ? 'Windows' : /Mac OS X|Macintosh/.test(s) ? 'Mac' : /CrOS/.test(s) ? 'ChromeOS'
      : /Linux/.test(s) ? 'Linux' : null;
  const browser = /Edg\//.test(s) ? 'Edge' : /OPR\/|Opera/.test(s) ? 'Opera' : /Firefox|FxiOS/.test(s) ? 'Firefox'
    : /Chrome|CriOS/.test(s) ? 'Chrome' : /Safari/.test(s) ? 'Safari' : null;
  if (browser && os) return `${browser} on ${os}`;
  return browser || os || 'Unknown device';
}

/** "just now", "5 minutes ago", "3 days ago". */
export function agoText(when, now = Date.now()) {
  const t = new Date(when).getTime();
  if (!Number.isFinite(t)) return 'unknown';
  const sec = Math.max(0, Math.round((now - t) / 1000));
  if (sec < 60) return 'just now';
  const unit = (n, name) => `${n} ${name}${n === 1 ? '' : 's'} ago`;
  if (sec < 3600) return unit(Math.floor(sec / 60), 'minute');
  if (sec < 86400) return unit(Math.floor(sec / 3600), 'hour');
  return unit(Math.floor(sec / 86400), 'day');
}
