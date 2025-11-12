import { verifyToken } from "../../../../helper/jwt";
import { identifyLanguage } from "../../../../helper/sarvam";

// Force Node.js runtime for AI operations
export const runtime = 'nodejs';

/**
 * POST /api/translate/identify
 * Identify the language of text
 * Body: { text: string }
 */
export async function POST(request) {
  try {
    // Verify authentication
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

    const { text } = await request.json();

    if (!text) {
      return new Response(
        JSON.stringify({ error: "Text is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const result = await identifyLanguage(text);

    if (!result) {
      return new Response(
        JSON.stringify({ error: "Language identification failed" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify(result),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('Language identification API error:', error);
    return new Response(
      JSON.stringify({
        error: process.env.NODE_ENV === 'development' ? error.message : 'Language identification failed'
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
