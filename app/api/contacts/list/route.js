import { connectDB } from "../../../../helper/db";
import User from "../../../../models/user";

// Force Node.js runtime for database operations
export const runtime = 'nodejs';

export async function GET(request) {
  await connectDB();

  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return new Response(
        JSON.stringify({ error: "User ID is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    console.log('🔍 Looking for user with userId:', userId);
    
    // Try to find by _id first (since /api/auth/me returns MongoDB _id)
    let user = await User.findById(userId).populate("contacts");
    
    if (!user) {
      // If not found by _id, try by user_id field
      user = await User.findOne({ user_id: userId }).populate("contacts");
    }
    
    if (!user) {
      console.log('❌ User not found with userId:', userId);
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }
    
    console.log('✅ User found:', user.username, 'with', user.contacts?.length || 0, 'contacts');

    // Remove sensitive data from contacts
    const contacts = user.contacts.map(contact => {
      const contactObj = contact.toObject();
      delete contactObj.password_hash;
      delete contactObj.__v;
      return contactObj;
    });

    return new Response(
      JSON.stringify({ contacts }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
