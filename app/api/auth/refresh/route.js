import { refreshAccessToken } from "../../../../helper/jwt";
import { serialize } from "cookie";

// Force Node.js runtime for JWT operations
export const runtime = 'nodejs';

export async function POST(request) {
  try {
    // Get refresh token from cookies instead of request body
    const refreshToken = request.cookies.get("refresh_token")?.value;

    if (!refreshToken) {
      return new Response(
        JSON.stringify({ error: "Refresh token is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const newTokens = refreshAccessToken(refreshToken);

    if (!newTokens) {
      return new Response(
        JSON.stringify({ error: "Invalid or expired refresh token" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const accessTokenCookie = serialize("access_token", newTokens.accessToken, {
      httpOnly: true,
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: newTokens.expiresIn / 1000,
      sameSite: "strict"
    });

    return new Response(
      JSON.stringify({ 
        message: "Token refreshed successfully",
        expiresIn: newTokens.expiresIn 
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": accessTokenCookie
        }
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
