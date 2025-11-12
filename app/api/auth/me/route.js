import { verifyToken } from "../../../../helper/jwt";

// Force Node.js runtime for JWT operations
export const runtime = 'nodejs';

export async function GET(request) {
  try {
    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return new Response(
        JSON.stringify({ error: "Not authenticated" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const decoded = verifyToken(accessToken);

    if (!decoded) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    return new Response(
      JSON.stringify({ 
        userId: decoded.id, 
        user_name: decoded.user_id,
        sessionId: `${decoded.id}_${decoded.iat * 1000}`
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}
