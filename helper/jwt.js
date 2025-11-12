import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || '63282a5dacee53cb6a7fd3769cb8b660a346644e7dca90146027353acc86907813201f1e58794fd50d270df411b0cc0d8da826e4e6a93c3efb829cc08b09a948';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || '1ee86593a5efcda4cb3219ffc1860756d6c313b2bf43d2a47ee0ce6625d519bd8df793678ebf13c5629b0801b137c9795c0b0dfab503770fad95a560f1c30ba';

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

const activeSessions = new Map();

export function signToken(payload, type = 'access') {
  const secret = type === 'refresh' ? JWT_REFRESH_SECRET : JWT_SECRET;
  const expiresIn = type === 'refresh' ? REFRESH_TOKEN_EXPIRY : ACCESS_TOKEN_EXPIRY;
  
  const options = {
    expiresIn,
    issuer: 'converso-messenger',
    audience: 'converso-users',
    algorithm: 'HS256'
  };

  return jwt.sign(payload, secret, options);
}

export function verifyToken(token, type = 'access') {
  try {
    const secret = type === 'refresh' ? JWT_REFRESH_SECRET : JWT_SECRET;

    const options = {
      issuer: 'converso-messenger',
      audience: 'converso-users',
      algorithms: ['HS256']
    };

    return jwt.verify(token, secret, options);
  } catch (err) {
    console.log(`JWT verification failed for ${type} token:`, err.message);
    return null;
  }
}

export function generateTokenPair(userId, user_id) {
  const accessToken = signToken({ id: userId, user_id }, 'access');
  const refreshToken = signToken({ id: userId, user_id }, 'refresh');
  
  const sessionId = `${userId}_${Date.now()}`;
  const expiresIn = 15 * 60 * 1000; // 15 minutes in milliseconds
  
  activeSessions.set(sessionId, {
    userId,
    user_id,
    accessToken,
    refreshToken,
    createdAt: new Date(),
    lastActivity: new Date(),
    isActive: true
  });

  return {
    accessToken,
    refreshToken,
    sessionId,
    expiresIn
  };
}

export function refreshAccessToken(refreshToken) {
  const decoded = verifyToken(refreshToken, 'refresh');
  if (!decoded) return null;

  const sessionId = `${decoded.id}_${decoded.iat * 1000}`;
  const session = activeSessions.get(sessionId);
  
  if (!session || !session.isActive) return null;

  const newAccessToken = signToken({ id: decoded.id, user_id: decoded.user_id }, 'access');
  const expiresIn = 15 * 60 * 1000;

  session.accessToken = newAccessToken;
  session.lastActivity = new Date();
  activeSessions.set(sessionId, session);

  return {
    accessToken: newAccessToken,
    expiresIn
  };
}

export function invalidateSession(sessionId) {
  if (activeSessions.has(sessionId)) {
    activeSessions.delete(sessionId);
  }
}

export function invalidateAllUserSessions(userId) {
  for (const [sessionId, session] of activeSessions.entries()) {
    if (session.userId === userId) {
      activeSessions.delete(sessionId);
    }
  }
}

export function updateSessionActivity(sessionId) {
  const session = activeSessions.get(sessionId);
  if (session) {
    session.lastActivity = new Date();
    activeSessions.set(sessionId, session);
  }
}

export function getActiveSessions(userId) {
  const userSessions = [];
  for (const [sessionId, session] of activeSessions.entries()) {
    if (session.userId === userId && session.isActive) {
      userSessions.push({
        sessionId,
        createdAt: session.createdAt,
        lastActivity: session.lastActivity
      });
    }
  }
  return userSessions;
}

export function cleanupExpiredSessions() {
  const now = new Date();
  const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days

  for (const [sessionId, session] of activeSessions.entries()) {
    if (now - session.lastActivity > maxAge) {
      activeSessions.delete(sessionId);
    }
  }
}

setInterval(cleanupExpiredSessions, 60 * 60 * 1000); // Cleanup every hour