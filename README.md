# Converso Messenger

A modern real-time messaging application with multi-language support and AI-powered translation features using Sarvam AI.

## Features

- 🔐 **Authentication** - Secure JWT-based authentication system
- 💬 **Real-time Messaging** - Instant messaging with Socket.IO
- 🌐 **Multi-language Support** - Chat in multiple Indian languages
- 🤖 **AI Translation** - Automatic message translation using Sarvam AI
- 📱 **Modern UI** - Beautiful, responsive interface built with Next.js and Tailwind CSS

## Getting Started

### Prerequisites

- Node.js 18+ 
- MongoDB (local or cloud instance)
- Sarvam AI API key (optional, for translation features)

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd converso-messenger
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

4. Edit `.env` and add your configuration:
   - `MONGODB_URI` - Your MongoDB connection string
   - `JWT_SECRET` - A secure random string for JWT signing
   - `JWT_REFRESH_SECRET` - A secure random string for refresh tokens
   - `SARVAM_API_KEY` - Your Sarvam AI API key (get it from [sarvam.ai](https://sarvam.ai))

5. Run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Sarvam AI Integration

This project uses [Sarvam AI](https://sarvam.ai) for intelligent translation features. The integration includes:

- **Automatic Translation** - Messages are automatically translated based on user preferences
- **Language Detection** - Automatically detects the language of incoming messages
- **Multi-language Support** - Supports major Indian languages (Hindi, Tamil, Telugu, Bengali, etc.)

### Setting up Sarvam AI

1. Sign up at [sarvam.ai](https://sarvam.ai) to get your API key
2. Add your API key to the `.env` file:
   ```
   SARVAM_API_KEY=your-api-key-here
   ```
3. The translation features will automatically work once the API key is configured

### Translation Features

- Messages are automatically translated when sender and receiver have different preferred languages
- Users can manually request translation via the API endpoint `/api/translate`
- Language identification is available at `/api/translate/identify`

### Testing Translation

To test the translation functionality, you can use the test endpoint:

**GET Request:**
```bash
curl "http://localhost:3000/api/translate/test?text=Hello&target=hi-IN&source=en-IN"
```

**POST Request:**
```bash
curl -X POST http://localhost:3000/api/translate/test \
  -H "Content-Type: application/json" \
  -d '{"text": "Hello, how are you?", "target": "hi-IN", "source": "en-IN"}'
```

Or visit in browser:
```
http://localhost:3000/api/translate/test?text=Hello&target=hi-IN&source=en-IN
```

This endpoint will show:
- API key status
- Translation result
- Language detection result
- Detailed error messages if something fails

## API Endpoints

- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user profile
- `POST /api/messages/send` - Send a message (with optional auto-translation)
- `POST /api/translate` - Translate text (requires authentication)
- `POST /api/translate/identify` - Identify language of text (requires authentication)
- `GET /api/translate/test` - Test translation endpoint (no authentication required)
- `POST /api/translate/test` - Test translation endpoint with POST (no authentication required)

## Project Structure

```
├── app/                  # Next.js app directory
│   ├── api/             # API routes
│   ├── auth/            # Authentication pages
│   ├── chat/            # Chat interface
│   └── profile/         # User profile
├── helper/              # Utility functions
│   ├── db.js           # Database connection
│   ├── jwt.js          # JWT utilities
│   └── sarvam.js       # Sarvam AI integration
├── models/              # Mongoose models
├── socket/              # Socket.IO server
└── _lib/                # Client-side libraries
```

## Technologies Used

- **Next.js 15** - React framework
- **Socket.IO** - Real-time communication
- **MongoDB** - Database
- **Mongoose** - MongoDB ODM
- **Sarvam AI** - AI translation services
- **Tailwind CSS** - Styling
- **JWT** - Authentication

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Sarvam AI Documentation](https://sarvam.ai/docs)
- [Socket.IO Documentation](https://socket.io/docs)
