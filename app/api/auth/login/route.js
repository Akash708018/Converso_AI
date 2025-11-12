import {connectDB} from "../../../../helper/db";
import User from "../../../../models/user";
import { generateTokenPair } from "../../../../helper/jwt";
import { serialize } from "cookie";

// Force Node.js runtime for JWT operations
export const runtime = 'nodejs';

export async function POST(request) {
  await connectDB();

  try {
    const { userId, password } = await request.json();

    if (!userId || !password) {
      return new Response(JSON.stringify({ error: "User ID and password required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const user = await User.findOne({ user_id: userId });
    if (!user) {
      return new Response(JSON.stringify({ error: "User not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return new Response(JSON.stringify({ error: "Invalid password" }), {
        status: 401,
        headers: { "Content-Type": "application/json" }
      });
    }

    const { accessToken, refreshToken, sessionId, expiresIn } = generateTokenPair(user._id, user.user_id);

    const accessTokenCookie = serialize("access_token", accessToken, {
      httpOnly: true,
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: expiresIn / 1000, // Convert to seconds
      sameSite: "strict"
    });

    const refreshTokenCookie = serialize("refresh_token", refreshToken, {
      httpOnly: true,
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      sameSite: "strict"
    });

    const userObj = user.toObject();
    delete userObj.password_hash;
    delete userObj.__v;

    return new Response(JSON.stringify({ 
      message: "Login successful", 
      user: userObj,
      sessionId,
      expiresIn 
    }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Set-Cookie": [accessTokenCookie, refreshTokenCookie]
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
