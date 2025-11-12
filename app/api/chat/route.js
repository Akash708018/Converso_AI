import { connectDB } from "../../../helper/db";
import Message from "../../../models/message";
import { verifyToken } from "../../../helper/jwt";

// Force Node.js runtime for JWT and database operations
export const runtime = 'nodejs';

export async function GET(request) {
  await connectDB();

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

    const { searchParams } = new URL(request.url);
    const contactId = searchParams.get("contactId");

    if (!contactId) {
      return new Response(
        JSON.stringify({ error: "Contact ID is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Get recent messages with this contact
    const messages = await Message.find({
      $or: [
        { sender: decoded.id, receiver: contactId },
        { sender: contactId, receiver: decoded.id }
      ]
    })
    .populate("sender", "username user_id")
    .populate("receiver", "username user_id")
    .sort({ timestamp: -1 })
    .limit(50);

    return new Response(
      JSON.stringify({ messages: messages.reverse() }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
