// app/page.jsx
export default function LandingPage() {
  return (
    <main className="min-h-screen flex flex-col justify-center items-center bg-gradient-to-r from-cyan-400 to-blue-500 px-6">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-10 text-center">
        <h1 className="text-4xl font-extrabold text-gray-900 mb-6">
          Welcome to <span className="text-cyan-600">Converso Messenger</span>
        </h1>
        <p className="text-gray-700 mb-8">
          Connect effortlessly with people worldwide using real-time chat, voice notes, and translations.
        </p>

        <div className="flex justify-center gap-6">
          <a
            href="/auth/login"
            className="px-6 py-3 rounded-md bg-cyan-600 text-white font-semibold transition hover:bg-cyan-700"
          >
            Get Started
          </a>
          <a
            href="/auth/signup"
            className="px-6 py-3 rounded-md border-2 border-cyan-600 text-cyan-600 font-semibold transition hover:bg-cyan-50"
          >
            Create Account
          </a>
        </div>
      </div>

      <footer className="mt-12 text-sm text-white opacity-80">
        &copy; 2025 Converso Messenger. All rights reserved.
      </footer>
    </main>
  );
}
