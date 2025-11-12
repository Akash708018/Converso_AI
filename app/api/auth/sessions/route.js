import { verifyToken, getActiveSessions, invalidateSession, invalidateAllUserSessions } from "../../../../helper/jwt";

export async function GET(request) {
  try {
    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return new Response(
        JSON.stringify({ error: "Not authenticated" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const decoded = verifyToken(accessToken);
    if (!decoded) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const sessions = getActiveSessions(decoded.id);
    
    return new Response(
      JSON.stringify({ sessions }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

export async function DELETE(request) {
  try {
    const accessToken = request.cookies.get("access_token")?.value;

    if (!accessToken) {
      return new Response(
        JSON.stringify({ error: "Not authenticated" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const decoded = verifyToken(accessToken);
    if (!decoded) {
      return new Response(
        JSON.stringify({ error: "Invalid token" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const { sessionId, allSessions } = await request.json();

    if (allSessions) {
      // Invalidate all user sessions
      invalidateAllUserSessions(decoded.id);
    } else if (sessionId) {
      // Invalidate specific session
      invalidateSession(sessionId);
    } else {
      return new Response(
        JSON.stringify({ error: "Session ID or allSessions flag required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ message: "Session(s) invalidated successfully" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
