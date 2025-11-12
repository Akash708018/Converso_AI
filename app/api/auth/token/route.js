import { verifyToken } from "../../../../helper/jwt";

export const runtime = 'nodejs';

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
        JSON.stringify({ error: "Invalid or expired token" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        accessToken: accessToken,
        userId: decoded.id,
        user_id: decoded.user_id
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
