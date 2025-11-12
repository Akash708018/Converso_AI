import { serialize } from 'cookie';
import { verifyToken, invalidateSession } from '../../../../helper/jwt';

// Force Node.js runtime for JWT operations
export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const accessToken = request.cookies.get("access_token")?.value;
    
    // Invalidate session if token exists
    if (accessToken) {
      const decoded = verifyToken(accessToken);
      if (decoded) {
        const sessionId = `${decoded.id}_${decoded.iat * 1000}`;
        invalidateSession(sessionId);
      }
    }

    // Clear both cookies
    const accessTokenCookie = serialize('access_token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 0,
      sameSite: 'strict',
      path: '/'
    });

    const refreshTokenCookie = serialize('refresh_token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 0,
      sameSite: 'strict',
      path: '/'
    });

    return new Response(JSON.stringify({ message: 'Logged out successfully' }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Set-Cookie': [accessTokenCookie, refreshTokenCookie]
      }
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
