import { connectDB } from '../../../../helper/db';
import User from '../../../../models/user';

// ...existing code...

export async function POST(request) {
  console.log('POST /api/auth/signup function invoked');
  console.log('Signup API called. Connecting to DB...');
  await connectDB();
  console.log('DB connection established.');

  try {
    const { userId, username, email, phoneNumber, preferredLanguage, password } = await request.json();
    console.log('Received request payload:', { userId, username, email, phoneNumber, preferredLanguage }); // Don't log password for security

    if (!userId || !username || !email || !password) {
      console.log('Missing required fields in payload.');
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    console.log('Checking if user already exists...');
    const existingUser = await User.findOne({
      $or: [{ user_id: userId }, { email }]
    });

    if (existingUser) {
      console.log('User already exists with provided userId or email.');
      return new Response(JSON.stringify({ error: 'User ID or Email already registered' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    console.log('Preparing new user instance...');
    const newUser = new User({
      user_id: userId,
      username,
      email,
      phone_number: phoneNumber || null,
      preferred_language: preferredLanguage || 'en',
      password_hash: password,
      status: 'offline'
    });

    console.log('Saving new user to DB...');
    await newUser.save();
    console.log('New user saved:', newUser);

    // Convert mongoose document to plain object and delete password_hash and __v for response
    const userObj = newUser.toObject();
    delete userObj.password_hash;
    delete userObj.__v;

    console.log('Signup successful. Responding to client.');
    return new Response(JSON.stringify({ message: 'User registered successfully', user: userObj }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (error) {
    console.error('Signup API error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
