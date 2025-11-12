import { connectDB } from "../../../../helper/db";
import User from "../../../../models/user";

// Force Node.js runtime for database operations
export const runtime = 'nodejs';

export async function POST(request) {
  await connectDB();

  try {
    const { phoneNumber, newPassword } = await request.json();

    if (!phoneNumber || !newPassword) {
      return new Response(
        JSON.stringify({ error: "Phone number and new password are required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    if (newPassword.length < 6) {
      return new Response(
        JSON.stringify({ error: "Password must be at least 6 characters long" }),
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

    // Update password
    user.password_hash = newPassword; // The pre-save middleware will hash it
    user.updated_at = new Date();
    await user.save();

    console.log('✅ Password reset successfully for user:', user.user_id);

    return new Response(
      JSON.stringify({
        message: "Password reset successfully",
        userId: user.user_id,
        username: user.username
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error('❌ API Error in reset-password:', error);
    return new Response(
      JSON.stringify({
        error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
      }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
