"use client";

import { useState, useEffect, useRef } from "react";
import socketManager from "../../_lib/socket";

export default function ChatPage() {
  const [currentUser, setCurrentUser] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [selectedContact, setSelectedContact] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [addingFriend, setAddingFriend] = useState(false);
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [isTyping, setIsTyping] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState({ connected: false });
  const [showTranslations, setShowTranslations] = useState(true); // Show translations by default
  const [userPreferences, setUserPreferences] = useState(null);
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // Initialize Socket.IO connection
  useEffect(() => {
    let isMounted = true;
    
    async function initializeSocket() {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "include"
        });
        
        if (response.ok) {
          const data = await response.json();
          if (isMounted) {
            setCurrentUser(data.userId);
            setUserPreferences(data);
          }
          
          // For Socket.IO, we need to get the actual JWT token from the server
          // Since we can't read HttpOnly cookies, we'll make a request to get the token
          console.log('🔑 Getting JWT token for Socket.IO connection...');
          
          try {
            // Get the access token from the server
            const tokenResponse = await fetch("/api/auth/token", {
              credentials: "include"
            });
            
            if (tokenResponse.ok) {
              const tokenData = await tokenResponse.json();
              const token = tokenData.accessToken;
              
                  console.log('🔌 Attempting Socket.IO connection with JWT token length:', token ? token.length : 0);
                  console.log('🔑 JWT token preview:', token ? token.substring(0, 50) + '...' : 'No token');
                  
                  try {
                    await socketManager.connect(token);
                    console.log('✅ Socket.IO connection attempt completed');
                    
                    // Check connection status
                    const connectionStatus = socketManager.getConnectionStatus();
                    console.log('🔍 Socket.IO connection status:', connectionStatus);
                  } catch (error) {
                    console.error('❌ Socket.IO connection failed:', error);
                  }
                  
                  if (isMounted) {
                    setupSocketListeners();
                    fetchContacts(data.userId);
                    
                    // Check connection status periodically
                    const statusCheck = setInterval(() => {
                      const status = socketManager.getConnectionStatus();
                      console.log('🔄 Periodic connection check:', status);
                      if (status.connected) {
                        clearInterval(statusCheck);
                      }
                    }, 2000);
                    
                    // Clear interval after 30 seconds
                    setTimeout(() => clearInterval(statusCheck), 30000);
                    
                    // Simple message refresh when Socket.IO reconnects
                    socketManager.on('connection_status', (status) => {
                      if (status.connected && selectedContact) {
                        console.log('🔄 Socket reconnected, refreshing messages...');
                        fetchMessages(selectedContact._id);
                      }
                    });
                  }
                } else {
                  console.error('❌ Failed to get JWT token for Socket.IO');
                }
              } catch (error) {
                console.error('❌ Socket.IO connection failed:', error);
              }
        } else {
          if (isMounted) {
            window.location.href = "/auth/login";
          }
        }
      } catch (error) {
        console.error("Failed to initialize socket:", error);
        if (isMounted) {
          window.location.href = "/auth/login";
        }
      }
    }
    
    initializeSocket();
    
    return () => {
      isMounted = false;
      socketManager.disconnect();
    };
  }, []);

  // Setup Socket.IO event listeners
  function setupSocketListeners() {
    console.log('🔧 Setting up Socket.IO event listeners...');
    
    // Connection status
    socketManager.on('connection_status', (status) => {
      console.log('📡 Connection status update:', status);
      setConnectionStatus(status);
    });

    // New message received
    socketManager.on('new_message', (data) => {
      console.log('📨 Client received new_message:', data);
      
      // Don't process messages from yourself to prevent duplicates
      if (data.message.sender.id === currentUser) {
        console.log('📨 Ignoring message from self to prevent duplicates');
        return;
      }
      
      const newMessage = {
        id: data.message.id,
        author: data.message.sender.id,
        text: data.message.content,
        timestamp: data.message.timestamp,
        messageType: data.message.messageType,
        replyTo: data.message.replyTo,
        translatedContent: data.message.translatedContent,
        originalLanguage: data.message.originalLanguage,
        translatedLanguage: data.message.translatedLanguage
      };
      
      console.log('📨 Adding message to UI:', {
        ...newMessage,
        hasTranslation: !!newMessage.translatedContent,
        translationData: newMessage.translatedContent ? {
          translatedContent: newMessage.translatedContent,
          originalLanguage: newMessage.originalLanguage,
          translatedLanguage: newMessage.translatedLanguage
        } : null
      });
      
      // Check if message already exists to prevent duplicates
      setMessages(prev => {
        // Check for exact duplicate by ID
        const exactDuplicate = prev.some(msg => msg.id === newMessage.id);
        if (exactDuplicate) {
          console.log('📨 Exact duplicate found by ID, skipping');
          return prev;
        }
        
        // Check for content-based duplicate (same text, author, and close timestamp)
        const contentDuplicate = prev.some(msg => 
          msg.text === newMessage.text && 
          msg.author === newMessage.author && 
          Math.abs(new Date(msg.timestamp) - new Date(newMessage.timestamp)) < 3000
        );
        
        if (contentDuplicate) {
          console.log('📨 Content duplicate found, skipping');
          return prev;
        }
        
        // Remove any temporary messages with the same content from the same author
        const filteredPrev = prev.filter(msg => 
          !(msg.isTemporary && msg.text === newMessage.text && msg.author === newMessage.author)
        );
        
        console.log('📨 Adding new message to UI');
        return [...filteredPrev, newMessage];
      });
      
      // Mark as read if it's from selected contact
      if (selectedContact && data.message.sender.id === selectedContact._id) {
        socketManager.markMessageAsRead(data.message.id);
      }
    });

    // Message sent confirmation
    socketManager.on('message_sent', (data) => {
      console.log('✅ Message sent confirmation received:', data);
      
      // Replace the most recent temporary message with real message
      setMessages(prev => {
        const tempMessages = prev.filter(msg => msg.isTemporary);
        if (tempMessages.length > 0) {
          const latestTemp = tempMessages[tempMessages.length - 1];
          return prev.map(msg => {
            if (msg.id === latestTemp.id && msg.isTemporary) {
              return {
                id: data.messageId,
                author: currentUser,
                text: msg.text,
                timestamp: data.timestamp,
                isTemporary: false
              };
            }
            return msg;
          });
        }
        return prev;
      });
    });

    // Typing indicators
    socketManager.on('user_typing', (data) => {
      if (data.isTyping) {
        setTypingUsers(prev => new Set([...prev, data.username]));
      } else {
        setTypingUsers(prev => {
          const newSet = new Set(prev);
          newSet.delete(data.username);
          return newSet;
        });
      }
    });

    // User status changes
    socketManager.on('user_status_change', (data) => {
      setContacts(prev => prev.map(contact => 
        contact._id === data.userId 
          ? { ...contact, status: data.status }
          : contact
      ));
    });

    // Message read receipts
    socketManager.on('message_read', (data) => {
      console.log('Message read:', data);
    });

    // Message reactions
    socketManager.on('reaction_added', (data) => {
      console.log('Reaction added:', data);
    });

    // Message editing
    socketManager.on('message_edited', (data) => {
      setMessages(prev => prev.map(msg => 
        msg.id === data.messageId 
          ? { ...msg, text: data.newContent, edited: true }
          : msg
      ));
    });

    // Message deletion
    socketManager.on('message_deleted', (data) => {
      setMessages(prev => prev.filter(msg => msg.id !== data.messageId));
    });
  }

  // Fetch contacts of the current user
  async function fetchContacts(userId) {
    try {
      const res = await fetch(`/api/contacts/list?userId=${userId}`, {
        credentials: "include"
      });
      if (res.ok) {
        const data = await res.json();
        setContacts(data.contacts);
        if (data.contacts.length > 0) {
          setSelectedContact(data.contacts[0]);
          fetchMessages(data.contacts[0]._id, userId);
        }
      }
    } catch (err) {
      console.error("Failed to fetch contacts", err);
    }
  }

  // Fetch messages between currentUser and selectedContact
  async function fetchMessages(contactId, userId = currentUser) {
    try {
      const res = await fetch(`/api/messages/history?contactId=${contactId}&userId=${userId}`, {
        credentials: "include"
      });
      if (res.ok) {
        const data = await res.json();
        // Transform messages to match UI format
        const formattedMessages = data.messages.map(msg => ({
          id: msg._id,
          author: msg.sender._id || msg.sender,
          text: msg.content,
          timestamp: msg.timestamp,
          messageType: msg.messageType,
          translatedContent: msg.translatedContent,
          originalLanguage: msg.originalLanguage,
          translatedLanguage: msg.translatedLanguage
        }));
        
        // Log translation data for debugging
        const messagesWithTranslation = formattedMessages.filter(m => m.translatedContent);
        if (messagesWithTranslation.length > 0) {
          console.log('🌐 Found messages with translations:', messagesWithTranslation.length);
          messagesWithTranslation.forEach(m => {
            console.log('  - Message:', {
              id: m.id,
              hasTranslation: !!m.translatedContent,
              translatedContent: m.translatedContent,
              originalLanguage: m.originalLanguage,
              translatedLanguage: m.translatedLanguage
            });
          });
        } else {
          console.log('ℹ️ No messages with translations found in history');
        }
        
        setMessages(formattedMessages);
      }
    } catch (err) {
      console.error("Failed to fetch messages", err);
    }
  }

  // Select a contact and load messages
  function handleSelectContact(contact) {
    setSelectedContact(contact);
    fetchMessages(contact._id);
  }

  // Send a new chat message
  async function handleSend() {
    if (input.trim() === "" || !selectedContact) return;

    const messageText = input.trim();
    setInput("");

    // Stop typing indicator
    if (isTyping) {
      socketManager.stopTyping(selectedContact._id);
      setIsTyping(false);
    }

    // Add message optimistically for immediate feedback
    const tempMessage = {
      id: `temp_${Date.now()}`, // temporary ID to prevent conflicts
      author: currentUser,
      text: messageText,
      timestamp: new Date().toISOString(),
      isTemporary: true // Mark as temporary
    };
    setMessages(prev => [...prev, tempMessage]);

    // Define sendViaAPI function here to have access to messageText
    async function sendViaAPI() {
      const res = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          receiverId: selectedContact._id,
          content: messageText,
          messageType: "text"
        }),
      });

      if (!res.ok) {
        console.error("Failed to persist message via API");
        // Remove the most recent temporary message if API failed
        setMessages(prev => {
          const tempMessages = prev.filter(msg => msg.isTemporary);
          if (tempMessages.length > 0) {
            const latestTemp = tempMessages[tempMessages.length - 1];
            return prev.filter(msg => msg.id !== latestTemp.id);
          }
          return prev;
        });
      } else {
        console.log('✅ Message persisted via API fallback');
        
        // Update the most recent temporary message to show it was sent via API
        setMessages(prev => {
          const tempMessages = prev.filter(msg => msg.isTemporary);
          if (tempMessages.length > 0) {
            const latestTemp = tempMessages[tempMessages.length - 1];
            return prev.map(msg => {
              if (msg.id === latestTemp.id && msg.isTemporary) {
                return {
                  ...msg,
                  isTemporary: false,
                  id: `api_${Date.now()}`
                };
              }
              return msg;
            });
          }
          return prev;
        });
        
        // Only refresh messages if Socket.IO is not connected
        // This prevents duplicates when Socket.IO is working
        if (!socketManager.getConnectionStatus().connected) {
          setTimeout(() => {
            if (selectedContact) {
              console.log('🔄 Refreshing messages after API send (Socket.IO not connected)');
              fetchMessages(selectedContact._id);
            }
          }, 1000);
        } else {
          console.log('📡 Socket.IO is connected, skipping API refresh to prevent duplicates');
        }
      }
    }

    try {
      // Check if Socket.IO is connected before sending
      const connectionStatus = socketManager.getConnectionStatus();
      console.log('🔍 Socket.IO status before sending:', connectionStatus);
      
      if (connectionStatus.connected) {
        console.log('📤 Sending message via Socket.IO to:', selectedContact._id);
        try {
          socketManager.sendMessage(selectedContact._id, messageText, "text");
          console.log('✅ Socket.IO message sent successfully');
        } catch (socketError) {
          console.error('❌ Socket.IO send failed:', socketError);
          // Fallback to API if Socket.IO send fails
          console.log('🔄 Falling back to API due to Socket.IO error');
          await sendViaAPI();
          
          // Update the most recent temporary message to show it was sent via API
          setMessages(prev => {
            const tempMessages = prev.filter(msg => msg.isTemporary);
            if (tempMessages.length > 0) {
              const latestTemp = tempMessages[tempMessages.length - 1];
              return prev.map(msg => {
                if (msg.id === latestTemp.id && msg.isTemporary) {
                  return {
                    ...msg,
                    isTemporary: false,
                    id: `api_${Date.now()}`
                  };
                }
                return msg;
              });
            }
            return prev;
          });
        }
      } else {
        console.warn('⚠️ Socket.IO not connected, using API fallback');
        await sendViaAPI();
      }
    } catch (err) {
      console.error("Failed to send message", err);
    }
  }

  // Scroll to newest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Enter key sends message
  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  // Handle typing indicators
  function handleInputChange(e) {
    const value = e.target.value;
    setInput(value);

    if (!selectedContact) return;

    // Start typing if not already typing
    if (!isTyping && value.trim()) {
      socketManager.startTyping(selectedContact._id);
      setIsTyping(true);
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set timeout to stop typing
    typingTimeoutRef.current = setTimeout(() => {
      if (isTyping) {
        socketManager.stopTyping(selectedContact._id);
        setIsTyping(false);
      }
    }, 1000);
  }

  // Add friend by phone number
  async function handleAddFriend() {
    if (!phoneNumber.trim()) return;

    setAddingFriend(true);
    try {
      const response = await fetch("/api/contacts/add-by-phone", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        credentials: "include",
        body: JSON.stringify({
          userId: currentUser,
          phoneNumber: phoneNumber.trim()
        })
      });

      if (response.ok) {
        const data = await response.json();
        // Add the new friend to contacts list
        setContacts(prev => [...prev, data.friend]);
        setPhoneNumber("");
        setShowAddFriendModal(false);
        alert("Friend added successfully!");
      } else {
        const error = await response.json();
        alert(error.error || "Failed to add friend");
      }
    } catch (error) {
      console.error("Failed to add friend:", error);
      alert("Failed to add friend. Please try again.");
    } finally {
      setAddingFriend(false);
    }
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            <svg className="w-8 h-8 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <p className="text-white/70">Loading user...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex">
      {/* Contacts Sidebar */}
      <aside className="w-80 bg-white/10 backdrop-blur-xl border-r border-white/20 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-white/20">
          <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                      </div>
                      <div>
                        <h1 className="text-xl font-bold text-white">Converso</h1>
                        <div className="flex items-center space-x-2">
                          <p className="text-white/70 text-sm">Messenger</p>
                          <div className={`w-2 h-2 rounded-full ${
                            connectionStatus.connected ? 'bg-green-400' : 'bg-red-400'
                          }`}></div>
                          <span className={`text-xs ${
                            connectionStatus.connected ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {connectionStatus.connected ? 'Connected' : 'Disconnected'}
                          </span>
                        </div>
                      </div>
                    </div>
            <button
              onClick={async () => {
                try {
                  await fetch("/api/auth/logout", {
                    method: "POST",
                    credentials: "include"
                  });
                  window.location.href = "/auth/login";
                } catch (error) {
                  console.error("Logout failed:", error);
                  window.location.href = "/auth/login";
                }
              }}
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition-all duration-200"
              title="Logout"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>

        {/* Add Friend Button */}
        <div className="px-4 pb-2">
          <button
            onClick={() => setShowAddFriendModal(true)}
            className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg flex items-center justify-center space-x-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
            <span>Add Friend</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="px-4 pb-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search contacts..."
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 pl-10 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent transition-all duration-200"
            />
            <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Contacts List */}
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {contacts.length === 0 && (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                </svg>
              </div>
              <p className="text-white/50 text-sm">No contacts found</p>
              <p className="text-white/30 text-xs mt-1">Add contacts to start chatting</p>
            </div>
          )}
          {contacts.map((contact, index) => (
            <div
              key={contact._id}
              onClick={() => handleSelectContact(contact)}
              className={`cursor-pointer p-4 rounded-xl mb-2 transition-all duration-300 transform hover:scale-[1.02] ${
                selectedContact?._id === contact._id 
                  ? "bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-400/30 shadow-lg shadow-purple-500/20" 
                  : "hover:bg-white/10 border border-transparent hover:shadow-lg hover:shadow-white/5"
              }`}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <div className="flex items-center space-x-3">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 ${
                  selectedContact?._id === contact._id 
                    ? "bg-gradient-to-r from-purple-500 to-pink-500 shadow-lg shadow-purple-500/30" 
                    : "bg-gradient-to-r from-gray-500 to-gray-600 hover:from-gray-400 hover:to-gray-500"
                }`}>
                  <span className="text-white font-semibold text-lg">
                    {contact.username.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-semibold truncate ${
                    selectedContact?._id === contact._id ? "text-white" : "text-white/90"
                  }`}>
                    {contact.username}
                  </p>
                  <p className={`text-sm ${
                    selectedContact?._id === contact._id ? "text-white/70" : "text-white/50"
                  }`}>
                    Online
                  </p>
                </div>
                {selectedContact?._id === contact._id && (
                  <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                )}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Chat Area */}
      <section className="flex-1 flex flex-col bg-white/5 backdrop-blur-xl">
        {/* Chat Header */}
        <header className="p-6 border-b border-white/20 bg-white/5">
          {selectedContact ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center">
                  <span className="text-white font-semibold text-lg">
                    {selectedContact.username.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">{selectedContact.username}</h2>
                  <p className="text-white/70 text-sm">Active now</p>
                </div>
              </div>
              {/* Translation Toggle */}
              <button
                onClick={() => setShowTranslations(!showTranslations)}
                className={`px-4 py-2 rounded-xl text-white text-sm transition-all duration-200 flex items-center space-x-2 border ${
                  showTranslations 
                    ? "bg-white/20 border-white/30" 
                    : "bg-white/10 border-white/20 hover:bg-white/15"
                }`}
                title={showTranslations ? "Hide translations" : "Show translations"}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                </svg>
                <span>{showTranslations ? "Hide Translation" : "Show Translation"}</span>
              </button>
            </div>
          ) : (
            <div className="text-center">
              <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Select a contact</h2>
              <p className="text-white/70 text-sm">Choose someone to start chatting</p>
            </div>
          )}
        </header>

        {/* Messages */}
        <main className="flex-1 p-6 overflow-y-auto space-y-4">
          {messages.length === 0 && selectedContact && (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-10 h-10 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <p className="text-white/50 text-sm">No messages yet</p>
              <p className="text-white/30 text-xs mt-1">Start the conversation</p>
            </div>
          )}
                  {messages.map((msg, index) => {
                    // Determine which text to show based on user preferences and translation availability
                    const isFromCurrentUser = msg.author === currentUser;
                    const hasTranslation = msg.translatedContent && msg.translatedContent.trim() !== '';
                    const shouldShowTranslation = showTranslations && hasTranslation;
                    
                    // Debug logging for translations
                    if (!isFromCurrentUser && hasTranslation) {
                      console.log('🌐 Message translation data:', {
                        messageId: msg.id,
                        hasTranslation,
                        translatedContent: msg.translatedContent,
                        originalLanguage: msg.originalLanguage,
                        translatedLanguage: msg.translatedLanguage,
                        showTranslations,
                        shouldShowTranslation,
                        originalText: msg.text
                      });
                    }
                    
                    // For incoming messages, show translation if available and toggle is on
                    // For outgoing messages, show original text (since translation is for receiver)
                    const displayText = isFromCurrentUser 
                      ? msg.text 
                      : (shouldShowTranslation && msg.translatedContent ? msg.translatedContent : msg.text);
                    
                    const showOriginalText = hasTranslation && !isFromCurrentUser && shouldShowTranslation;
                    
                    return (
                      <div
                        key={msg.id || `msg-${index}-${msg.timestamp}`}
                        className={`flex ${isFromCurrentUser ? "justify-end" : "justify-start"} animate-fade-in`}
                        style={{ animationDelay: `${index * 100}ms` }}
                      >
                        <div
                          className={`max-w-xs lg:max-w-md px-4 py-3 rounded-2xl transition-all duration-300 transform hover:scale-[1.02] ${
                            isFromCurrentUser
                              ? "bg-gradient-to-r from-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/30"
                              : "bg-white/20 text-white border border-white/20 shadow-lg shadow-white/10"
                          }`}
                        >
                          {/* Display translated text or original */}
                          <div className="text-sm leading-relaxed">{displayText}</div>
                          
                          {/* Show original text below if translation is displayed */}
                          {showOriginalText && (
                            <div className="text-xs mt-2 pt-2 border-t border-white/20 text-white/60 italic">
                              <span className="font-semibold">Original: </span>
                              {msg.text}
                            </div>
                          )}
                          
                          {/* Translation indicator */}
                          {hasTranslation && !isFromCurrentUser && (
                            <div className="text-xs mt-1 text-white/50 flex items-center space-x-1">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                              </svg>
                              <span>
                                {shouldShowTranslation 
                                  ? `Translated from ${msg.originalLanguage || 'auto'}` 
                                  : 'Translation available'}
                              </span>
                            </div>
                          )}
                          
                          <div className={`text-xs mt-2 ${
                            isFromCurrentUser ? "text-white/70" : "text-white/50"
                          }`}>
                            {new Date(msg.timestamp).toLocaleTimeString()}
                            {msg.edited && <span className="ml-2 text-white/50">(edited)</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  
                  {/* Typing indicators */}
                  {typingUsers.size > 0 && (
                    <div className="flex justify-start animate-fade-in">
                      <div className="bg-white/20 text-white border border-white/20 px-4 py-3 rounded-2xl shadow-lg backdrop-blur-sm">
                        <div className="flex items-center space-x-2">
                          <div className="flex space-x-1">
                            <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce"></div>
                            <div className="w-2 h-2 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                            <div className="w-2 h-2 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                          </div>
                          <span className="text-sm text-white/70 font-medium">
                            {Array.from(typingUsers).join(', ')} {typingUsers.size === 1 ? 'is' : 'are'} typing...
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div ref={messagesEndRef} />
        </main>

        {/* Message Input */}
        {selectedContact && (
          <footer className="p-6 border-t border-white/20 bg-gradient-to-r from-white/5 to-white/10 backdrop-blur-xl">
            <div className="flex items-end space-x-4">
              <div className="flex-1 relative group">
                        <textarea
                          rows={1}
                          placeholder="Type your message..."
                          value={input}
                          onChange={handleInputChange}
                          onKeyDown={handleKeyDown}
                          className="w-full bg-white/10 border border-white/20 rounded-2xl px-4 py-3 pr-12 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-purple-400 focus:border-transparent resize-none transition-all duration-300 group-hover:bg-white/15 group-hover:border-white/30"
                          style={{ minHeight: '48px', maxHeight: '120px' }}
                        />
                <button className="absolute right-3 top-1/2 transform -translate-y-1/2 p-1 text-white/50 hover:text-white transition-all duration-200 hover:scale-110">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                  </svg>
                </button>
              </div>
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:from-gray-500 disabled:to-gray-600 text-white p-3 rounded-2xl transition-all duration-300 transform hover:scale-110 hover:shadow-lg hover:shadow-purple-500/30 disabled:transform-none disabled:cursor-not-allowed disabled:shadow-none"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </footer>
        )}
      </section>

      {/* Add Friend Modal */}
      {showAddFriendModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl shadow-2xl p-6 w-full max-w-md animate-slide-in transform hover:scale-[1.02] transition-all duration-300">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-white">Add Friend</h3>
              <button
                onClick={() => setShowAddFriendModal(false)}
                className="text-white/70 hover:text-white transition-colors duration-200"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-white/90 text-sm font-medium mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="Enter phone number (e.g., +1234567890)"
                  className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent transition-all duration-200"
                />
              </div>

              <div className="flex space-x-3">
                <button
                  onClick={() => setShowAddFriendModal(false)}
                  className="flex-1 px-4 py-3 bg-white/10 border border-white/20 text-white rounded-xl hover:bg-white/20 transition-all duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddFriend}
                  disabled={!phoneNumber.trim() || addingFriend}
                  className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 disabled:from-gray-500 disabled:to-gray-600 text-white font-semibold py-3 px-4 rounded-xl transition-all duration-200 transform hover:scale-[1.02] hover:shadow-lg disabled:transform-none disabled:cursor-not-allowed"
                >
                  {addingFriend ? (
                    <div className="flex items-center justify-center">
                      <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Adding...
                    </div>
                  ) : (
                    "Add Friend"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
