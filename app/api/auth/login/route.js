import { connectDB } from '../../../../helper/db';
import User from '../../../../models/user';
import { signToken } from '../../../../helper/jwt';
import { serialize } from 'cookie';

// ...existing code...

export async function POST(request) {
  await connectDB();

  try {
    const { userId, password } = await request.json();

    if (!userId || !password) {
      return new Response(JSON.stringify({ error: 'User ID and password are required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const user = await User.findOne({ user_id: userId });

    if (!user) {
      return new Response(JSON.stringify({ error: 'User not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return new Response(JSON.stringify({ error: 'Invalid password' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const token = signToken({ id: user._id, user_id: user.user_id });

    const cookie = serialize('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      sameSite: 'strict',
      path: '/'
    });

    // Remove sensitive fields
    const userObj = user.toObject();
    delete userObj.password_hash;
    delete userObj.__v;

    return new Response(JSON.stringify({ message: 'Login successful', user: userObj }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Set-Cookie': cookie
      }
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
