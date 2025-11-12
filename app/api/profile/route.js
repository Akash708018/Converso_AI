import { connectDB } from "../../../helper/db";
import User from "../../../models/user";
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

    const user = await User.findById(decoded.id);
    if (!user) {
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Remove sensitive data
    const userObj = user.toObject();
    delete userObj.password_hash;
    delete userObj.__v;

    return new Response(
      JSON.stringify({ user: userObj }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}

export async function PUT(request) {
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

    const { username, email, phone_number, preferred_language } = await request.json();

    const user = await User.findById(decoded.id);
    if (!user) {
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    }

    // Update user fields
    if (username) user.username = username;
    if (email) user.email = email;
    if (phone_number !== undefined) user.phone_number = phone_number;
    if (preferred_language) user.preferred_language = preferred_language;

    await user.save();

    // Remove sensitive data
    const userObj = user.toObject();
    delete userObj.password_hash;
    delete userObj.__v;

    return new Response(
      JSON.stringify({ 
        message: "Profile updated successfully", 
        user: userObj 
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
