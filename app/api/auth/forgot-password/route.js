import { connectDB } from "../../../../helper/db";
import User from "../../../../models/user";

// Force Node.js runtime for database operations
export const runtime = 'nodejs';

export async function POST(request) {
  await connectDB();

  try {
    const { phoneNumber } = await request.json();

    if (!phoneNumber) {
      return new Response(
        JSON.stringify({ error: "Phone number is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Find user by phone number
    const user = await User.findOne({ phone_number: phoneNumber });

    if (!user) {
      return new Response(
        JSON.stringify({ error: "No account found with this phone number" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Return success - phone number exists
    return new Response(
      JSON.stringify({
        message: "Phone number verified successfully",
        userId: user.user_id,
        username: user.username
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error('❌ API Error in forgot-password:', error);
    return new Response(
      JSON.stringify({
        error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
