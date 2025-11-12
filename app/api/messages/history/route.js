import { connectDB } from "../../../../helper/db";
import Message from "../../../../models/message";
import { verifyToken } from "../../../../helper/jwt";

// Force Node.js runtime for database operations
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
    const userId = searchParams.get("userId");

    if (!contactId || !userId) {
      return new Response(
        JSON.stringify({ error: "Contact ID and User ID are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Verify the user is requesting their own messages
    if (decoded.id !== userId) {
      return new Response(
        JSON.stringify({ error: "Unauthorized to access these messages" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log('📜 Fetching message history for users:', userId, 'and', contactId);

    const messages = await Message.find({
      $or: [
        { sender: userId, receiver: contactId },
        { sender: contactId, receiver: userId }
      ],
      deleted: { $ne: true } // Exclude deleted messages
    })
    .populate("sender", "username user_id")
    .populate("receiver", "username user_id")
    .sort({ timestamp: 1 });

    console.log('📜 Found', messages.length, 'messages in history');

    return new Response(
      JSON.stringify({ 
        messages,
        count: messages.length,
        participants: {
          user: userId,
          contact: contactId
        }
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('❌ Error fetching message history:', error);
    return new Response(
      JSON.stringify({ 
        error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
