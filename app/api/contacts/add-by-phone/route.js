import { connectDB } from "../../../../helper/db";
import User from "../../../../models/user";
import { verifyToken } from "../../../../helper/jwt";

// Force Node.js runtime for database operations
export const runtime = 'nodejs';

export async function POST(request) {
  await connectDB();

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

    const { phoneNumber } = await request.json();

    if (!phoneNumber) {
      return new Response(
        JSON.stringify({ error: "Phone number is required" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Get current user
    const currentUser = await User.findById(decoded.id);
    if (!currentUser) {
      return new Response(
        JSON.stringify({ error: "Current user not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Clean and validate phone number
    const cleanPhoneNumber = phoneNumber.replace(/\D/g, ''); // Remove non-digits
    if (cleanPhoneNumber.length < 10) {
      return new Response(
        JSON.stringify({ error: "Invalid phone number format" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Search for user by phone number (with different formats)
    const phoneFormats = [
      cleanPhoneNumber,
      `+${cleanPhoneNumber}`,
      `+1${cleanPhoneNumber}`,
      `+91${cleanPhoneNumber}`,
      phoneNumber // Original format
    ];

    const friendUser = await User.findOne({ 
      phone_number: { $in: phoneFormats } 
    });

    if (!friendUser) {
      return new Response(
        JSON.stringify({ 
          error: "No user found with this phone number",
          suggestion: "Make sure the person has registered with this phone number on Converso"
        }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Check if trying to add self
    if (friendUser._id.toString() === currentUser._id.toString()) {
      return new Response(
        JSON.stringify({ error: "You cannot add yourself as a contact" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Check if already in contacts
    if (currentUser.contacts.some(
      (id) => id.toString() === friendUser._id.toString()
    )) {
      return new Response(
        JSON.stringify({ 
          message: "User already in your contact list",
          friend: {
            _id: friendUser._id,
            username: friendUser.username,
            user_id: friendUser.user_id,
            phone_number: friendUser.phone_number,
            status: friendUser.status,
            avatar_url: friendUser.avatar_url
          }
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Add friend to contacts
    currentUser.contacts.push(friendUser._id);
    await currentUser.save();

    // Return friend data (excluding sensitive fields)
    const friendData = {
      _id: friendUser._id,
      username: friendUser.username,
      user_id: friendUser.user_id,
      phone_number: friendUser.phone_number,
      status: friendUser.status,
      avatar_url: friendUser.avatar_url,
      preferred_language: friendUser.preferred_language
    };

    return new Response(
      JSON.stringify({ 
        message: "Friend added successfully", 
        friend: friendData 
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Add friend error:", error);
    return new Response(
      JSON.stringify({ error: error.message }), 
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
