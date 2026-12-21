const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { Redis } = require("@upstash/redis");

const JWT_SECRET = process.env.JWT_SECRET;
const ACCESS_TTL_SECONDS = 60 * 15; // 15 minutes
const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

if (!JWT_SECRET) {
  throw new Error("Missing JWT_SECRET in environment variables.");
}

const redis = Redis.fromEnv();

function sessionKey(userId, sessionId) {
  return `cs:session:${userId}:${sessionId}`;
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function signAccessToken(userId, sessionId) {
  return jwt.sign({ sub: userId, sid: sessionId, typ: "access" }, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: ACCESS_TTL_SECONDS,
  });
}

function signRefreshToken(userId, sessionId) {
  return jwt.sign({ sub: userId, sid: sessionId, typ: "refresh", jti: crypto.randomUUID() }, JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: REFRESH_TTL_SECONDS,
  });
}

/**
 * Issues a new anonymous user session with an access token and rotating refresh token.
 */
async function createGuestSession() {
  const userId = crypto.randomUUID();
  const sessionId = crypto.randomUUID();

  const accessToken = signAccessToken(userId, sessionId);
  const refreshToken = signRefreshToken(userId, sessionId);

  await redis.set(
    sessionKey(userId, sessionId),
    JSON.stringify({
      userId,
      refreshHash: hashToken(refreshToken),
      createdAt: Date.now(),
    }),
    { ex: REFRESH_TTL_SECONDS }
  );

  return {
    userId,
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TTL_SECONDS,
  };
}

/**
 * Rotates a refresh token: verifies the hash in Redis, issues a new pair,
 * and invalidates the old refresh token immediately.
 */
async function rotateSession(refreshToken) {
  const decoded = jwt.verify(refreshToken, JWT_SECRET, { algorithms: ["HS256"] });
  if (decoded?.typ !== "refresh" || !decoded?.sub || !decoded?.sid) {
    throw new Error("Invalid refresh token.");
  }

  const key = sessionKey(decoded.sub, decoded.sid);
  const raw = await redis.get(key);
  if (!raw) {
    throw new Error("Session expired.");
  }

  const session = typeof raw === "string" ? JSON.parse(raw) : raw;
  const incomingHash = hashToken(refreshToken);

  // Reuse detection: if the hash doesn't match, revoke the entire session
  if (session.refreshHash !== incomingHash) {
    await redis.del(key);
    throw new Error("Refresh token reuse detected. Session revoked.");
  }

  const newAccessToken = signAccessToken(decoded.sub, decoded.sid);
  const newRefreshToken = signRefreshToken(decoded.sub, decoded.sid);

  await redis.set(
    key,
    JSON.stringify({
      ...session,
      refreshHash: hashToken(newRefreshToken),
      rotatedAt: Date.now(),
    }),
    { ex: REFRESH_TTL_SECONDS }
  );

  return {
    userId: decoded.sub,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    expiresIn: ACCESS_TTL_SECONDS,
  };
}

/**
 * Express middleware that verifies the Bearer access token + active Redis session.
 */
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({ error: "Missing or invalid authorization token." });
    }

    const decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
    if (decoded?.typ !== "access" || !decoded?.sub || !decoded?.sid) {
      return res.status(401).json({ error: "Malformed access token." });
    }

    const activeSession = await redis.get(sessionKey(decoded.sub, decoded.sid));
    if (!activeSession) {
      return res.status(401).json({ error: "Session expired or revoked." });
    }

    req.userId = decoded.sub;
    req.sessionId = decoded.sid;
    return next();
  } catch {
    return res.status(401).json({ error: "Unauthorized session." });
  }
}

module.exports = {
  createGuestSession,
  rotateSession,
  requireAuth,
};