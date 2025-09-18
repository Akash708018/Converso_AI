"use client";

import { useState, useEffect, useRef } from "react";

const mockUsers = [
  { id: 1, username: "Alice", avatarUrl: null, lastMessage: "Hey there!", email: "alice@example.com" },
  { id: 2, username: "Bob", avatarUrl: null, lastMessage: "What's up?", email: "bob@example.com" },
  { id: 3, username: "Charlie", avatarUrl: null, lastMessage: "Good morning", email: "charlie@example.com" },
];

const mockMessages = {
  1: [
    { id: 1, author: "Alice", text: "Hey there!" },
    { id: 2, author: "You", text: "Hi Alice" },
  ],
  2: [
    { id: 1, author: "Bob", text: "What's up?" },
    { id: 2, author: "You", text: "All good, thanks" },
  ],
  3: [
    { id: 1, author: "Charlie", text: "Good morning" },
  ],
};

export default function ChatPage() {
  const [users, setUsers] = useState(mockUsers);
  const [filteredUsers, setFilteredUsers] = useState(mockUsers);
  const [selectedUser, setSelectedUser] = useState(mockUsers[0]);
  const [messages, setMessages] = useState(mockMessages[mockUsers[0].id] || []);
  const [input, setInput] = useState("");
  const [editProfile, setEditProfile] = useState(false);

  // For profile edit form
  const [profileName, setProfileName] = useState(selectedUser.username);
  const [profileEmail, setProfileEmail] = useState(selectedUser.email);

  const messagesEndRef = useRef(null);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Reset profile form when selectedUser changes
  useEffect(() => {
    setProfileName(selectedUser.username);
    setProfileEmail(selectedUser.email);
    setEditProfile(false);
  }, [selectedUser]);

  // Search users
  const handleSearch = (e) => {
    const input = e.target.value.toLowerCase();
    setFilteredUsers(
      users.filter((user) => user.username.toLowerCase().includes(input))
    );
  };

  const handleSelectUser = (user) => {
    setSelectedUser(user);
    setMessages(mockMessages[user.id] || []);
  };

  const handleSend = () => {
    if (input.trim() === "") return;
    const newMessage = {
      id: messages.length + 1,
      author: "You",
      text: input.trim(),
    };
    setMessages([...messages, newMessage]);
    setInput("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Save profile changes mock function
  const handleSaveProfile = () => {
    const updatedUser = { ...selectedUser, username: profileName, email: profileEmail };
    const updatedUsers = users.map((u) => (u.id === selectedUser.id ? updatedUser : u));
    setUsers(updatedUsers);
    setFilteredUsers(updatedUsers);
    setSelectedUser(updatedUser);
    setEditProfile(false);
    alert("Profile updated (mock)");
  };

  return (
    <main className="flex h-screen max-w-7xl mx-auto bg-gray-50 shadow-lg rounded-lg overflow-hidden">
      {/* Sidebar */}
      <aside className="w-80 bg-white border-r border-gray-200 flex flex-col">
        {/* Profile */}
        <div className="flex items-center px-6 py-4 border-b border-gray-200">
          <div className="w-12 h-12 rounded-full bg-cyan-600 text-white flex items-center justify-center font-bold text-xl">
            Y
          </div>
          <div className="ml-4">
            <div className="font-semibold text-gray-900">You</div>
            <div className="text-sm text-gray-500">Online</div>
          </div>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-gray-200">
          <input
            type="text"
            placeholder="Search users"
            onChange={handleSearch}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        {/* User list */}
        <ul className="flex-1 overflow-y-auto">
          {filteredUsers.length === 0 && (
            <li className="text-center text-gray-400 py-4">No users found.</li>
          )}
          {filteredUsers.map((user) => (
            <li
              key={user.id}
              onClick={() => handleSelectUser(user)}
              className={`flex items-center px-4 py-3 hover:bg-cyan-100 cursor-pointer ${
                selectedUser?.id === user.id ? "bg-cyan-200" : ""
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 font-bold text-lg">
                {user.username.charAt(0)}
              </div>
              <div className="ml-3 flex flex-col">
                <span className="font-medium text-gray-900">{user.username}</span>
                <span className="text-xs text-gray-500 truncate max-w-xs">
                  {user.lastMessage}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </aside>

      {/* Chat area */}
      <section className="flex-1 flex flex-col bg-white border-r border-gray-200">
        {/* Chat header */}
        <header className="flex items-center border-b border-gray-200 px-6 py-4">
          <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center text-gray-600 font-bold text-lg">
            {selectedUser?.username.charAt(0)}
          </div>
          <h2 className="ml-4 font-semibold text-xl text-gray-900">
            {selectedUser?.username}
          </h2>
        </header>

        {/* Messages */}
        <main className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-gray-400 mt-12">No messages.</div>
          )}
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-xs p-3 rounded-lg ${
                msg.author === "You" ? "bg-cyan-500 text-white ml-auto" : "bg-gray-200"
              }`}
            >
              <div className="font-semibold mb-1">{msg.author}</div>
              <div className="whitespace-pre-wrap">{msg.text}</div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </main>

        {/* Input */}
        <footer className="border-t border-gray-200 px-6 py-4 flex items-center gap-4">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            placeholder="Type your message..."
            className="flex-1 resize-none border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            onClick={handleSend}
            className="bg-cyan-600 text-white px-5 py-2 rounded-md font-semibold hover:bg-cyan-700 transition"
          >
            Send
          </button>
        </footer>
      </section>

      {/* User Profile & Edit Section */}
      <aside className="w-72 bg-white p-6">
        <h3 className="text-xl font-semibold mb-4 text-gray-900">
          User Profile
        </h3>

        {!editProfile ? (
          <>
            <p className="mb-2 text-gray-700">
              <span className="font-semibold">Username:</span> {selectedUser.username}
            </p>
            <p className="mb-4 text-gray-700">
              <span className="font-semibold">Email:</span> {selectedUser.email}
            </p>
            <button
              onClick={() => setEditProfile(true)}
              className="bg-cyan-600 text-white px-4 py-2 rounded-md font-semibold hover:bg-cyan-700 transition"
            >
              Edit Profile
            </button>
          </>
        ) : (
          <>
            <div className="mb-4">
              <label className="block font-semibold mb-1" htmlFor="profileName">
                Username
              </label>
              <input
                id="profileName"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div className="mb-4">
              <label className="block font-semibold mb-1" htmlFor="profileEmail">
                Email
              </label>
              <input
                id="profileEmail"
                value={profileEmail}
                onChange={(e) => setProfileEmail(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                type="email"
              />
            </div>

            <div className="flex gap-4">
              <button
                onClick={handleSaveProfile}
                className="bg-cyan-600 text-white px-4 py-2 rounded-md font-semibold hover:bg-cyan-700 transition"
              >
                Save
              </button>
              <button
                onClick={() => setEditProfile(false)}
                className="bg-gray-300 text-gray-700 px-4 py-2 rounded-md font-semibold hover:bg-gray-400 transition"
              >
                Cancel
              </button>
            </div>
          </>
        )}
      </aside>
    </main>
  );
}
