const { Server } = require('socket.io');
const { connectDB } = require('../helper/db.js');
const { verifyToken } = require('../helper/jwt.js');

// Import ES6 modules using dynamic import
let User, Message, Conversation;
let translateText, identifyLanguage, mapToSarvamLanguageCode;

async function loadModels() {
  try {
    const userModule = await import('../models/user.js');
    const messageModule = await import('../models/message.js');
    const conversationModule = await import('../models/conversation.js');
    const sarvamModule = await import('../helper/sarvam.js');
    
    User = userModule.default;
    Message = messageModule.default;
    Conversation = conversationModule.default;
    
    // Load translation functions
    translateText = sarvamModule.translateText;
    identifyLanguage = sarvamModule.identifyLanguage;
    mapToSarvamLanguageCode = sarvamModule.mapToSarvamLanguageCode;
    
    console.log('✅ Models and translation functions loaded successfully');
  } catch (error) {
    console.error('❌ Error loading models:', error);
    throw error;
  }
}

class SocketServer {
  constructor(app) {
    console.log('🚀 Initializing Socket.IO server...');
    this.app = app;
    this.server = app;
    this.io = new Server(this.server, {
      cors: {
        origin: ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:3001"],
        methods: ["GET", "POST"],
        credentials: true
      },
      transports: ['websocket', 'polling'],
      allowEIO3: true
    });
    
    console.log('✅ Socket.IO server created');
    
    this.connectedUsers = new Map(); // socketId -> userId
    this.userSockets = new Map(); // userId -> Set of socketIds
    
    // Load models first, then setup middleware
    this.initialize();
    
    // Add connection error handling
    this.io.on('connect_error', (error) => {
      console.error('❌ Socket.IO connection error:', error);
    });
  }

  async initialize() {
    try {
      await loadModels();
      this.setupMiddleware();
      this.setupEventHandlers();
      console.log('✅ Socket.IO server initialization complete');
    } catch (error) {
      console.error('❌ Socket.IO server initialization failed:', error);
    }
  }

  setupMiddleware() {
    // Authentication middleware
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        console.log('🔍 Socket.IO auth attempt - token present:', !!token);
        
        if (!token) {
          console.log('❌ Socket.IO auth failed - no token provided');
          return next(new Error('No token provided'));
        }

        const decoded = verifyToken(token);
        if (!decoded) {
          console.log('❌ Socket.IO auth failed - invalid token');
          return next(new Error('Invalid or expired token'));
        }
        
        console.log('✅ Socket.IO auth successful for user:', decoded.id);

        // Get user from database
        const user = await User.findById(decoded.id);
        if (!user) {
          return next(new Error('User not found'));
        }

        socket.userId = decoded.id;
        socket.user = user;
        console.log('✅ Socket.IO auth middleware completed for user:', decoded.id);
        next();
      } catch (error) {
        console.error('Socket.IO auth error:', error);
        next(new Error('Authentication failed'));
      }
    });

    // Connection middleware
    this.io.use(async (socket, next) => {
      try {
        await connectDB();
        console.log('✅ Socket.IO database connection middleware completed');
        next();
      } catch (error) {
        console.error('❌ Socket.IO database connection failed:', error);
        next(new Error('Database connection failed'));
      }
    });
  }

  setupEventHandlers() {
    console.log('🔧 Setting up Socket.IO event handlers...');
    
    this.io.on('connection', async (socket) => {
      console.log(`🔌 Socket.IO connection established: ${socket.id}`);
      console.log(`👤 User ${socket.user?.username || 'Unknown'} connected with socket ${socket.id}`);
      console.log(`👤 Socket user data:`, socket.user);
      
      try {
        // Store user connection
        this.connectedUsers.set(socket.id, socket.userId);
        
        if (!this.userSockets.has(socket.userId)) {
          this.userSockets.set(socket.userId, new Set());
        }
        this.userSockets.get(socket.userId).add(socket.id);
        
        console.log(`👤 User ${socket.user.username} (${socket.userId}) connected with socket ${socket.id}`);
        console.log(`📊 Total connected users: ${this.connectedUsers.size}`);
        console.log(`📊 User sockets map:`, Array.from(this.userSockets.keys()));

        // Join user to their personal room
        socket.join(`user_${socket.userId}`);
        
        // Notify contacts about online status
        await this.notifyContactsOnlineStatus(socket.userId, 'online');

        // Setup message handlers
        this.setupMessageHandlers(socket);

        // Handle disconnection
        socket.on('disconnect', async () => {
          await this.handleDisconnection(socket);
        });

        // Handle errors
        socket.on('error', (error) => {
          console.error(`Socket error for user ${socket.userId}:`, error);
        });

      } catch (error) {
        console.error('Connection setup error:', error);
        socket.disconnect();
      }
    });
  }

  setupMessageHandlers(socket) {
    // Handle sending messages
    socket.on('send_message', async (data) => {
      try {
        console.log('📤 Server received send_message:', data);
        const { receiverId, content, messageType = 'text' } = data;
        
        if (!receiverId || !content) {
          console.log('❌ Missing receiverId or content');
          socket.emit('message_error', { message: 'Receiver ID and content are required' });
          return;
        }

        // Validate receiver exists and get sender info
        const receiver = await User.findById(receiverId);
        if (!receiver) {
          console.log('❌ Receiver not found:', receiverId);
          socket.emit('message_error', { message: 'Receiver not found' });
          return;
        }

        const sender = socket.user || await User.findById(socket.userId);
        if (!sender) {
          console.log('❌ Sender not found:', socket.userId);
          socket.emit('message_error', { message: 'Sender not found' });
          return;
        }

        // Always translate to receiver's preferred language (if set)
        let translatedContent = null;
        let originalLang = 'en-IN';
        let translatedLang = 'en-IN';

        console.log('🌐 Socket translation check:', {
          receiverLang: receiver.preferred_language,
          hasReceiverLanguage: !!receiver.preferred_language,
          content: content.substring(0, 50)
        });

        // Get target language (receiver's preferred language) - always translate to receiver's language
        const targetLang = receiver.preferred_language 
          ? mapToSarvamLanguageCode(receiver.preferred_language)
          : 'en-IN';
        
        translatedLang = targetLang;

        // Always attempt translation if receiver has a preferred language
        if (receiver.preferred_language) {
          try {
            console.log('🔄 Starting translation process in socket...');
            console.log('🎯 Target language (receiver):', targetLang);

            // Identify source language from the message content
            console.log('🔍 Detecting source language for:', content.substring(0, 50));
            const langDetection = await identifyLanguage(content);
            
            if (langDetection && langDetection.language) {
              originalLang = langDetection.language;
              console.log('✅ Detected source language:', originalLang);
            } else {
              // Fallback to sender's preferred language if detection fails
              originalLang = sender.preferred_language 
                ? mapToSarvamLanguageCode(sender.preferred_language)
                : 'en-IN';
              console.log('⚠️ Language detection failed, using sender preferred language:', originalLang);
            }

            // Translate if target language is different from detected language
            if (originalLang !== targetLang) {
              console.log(`🔄 Translating from ${originalLang} to ${targetLang}...`);
              translatedContent = await translateText(content, targetLang, originalLang);
              if (translatedContent) {
                console.log(`✅ Message translated successfully in socket: "${content}" -> "${translatedContent}"`);
              } else {
                console.warn(`⚠️ Translation returned null for ${originalLang} to ${targetLang}`);
              }
            } else {
              console.log(`ℹ️ No translation needed: source (${originalLang}) and target (${targetLang}) are the same`);
            }
          } catch (translationError) {
            // Log the error but don't fail the message send
            const errorMessage = translationError.message || translationError.toString();
            const statusCode = translationError.statusCode;
            
            console.error('❌ Socket translation error:', {
              statusCode,
              message: errorMessage,
              receiverLang: receiver.preferred_language
            });
            
            if (statusCode === 403) {
              console.error('⚠️ Translation failed (403): API key subscription issue. Message will be sent without translation.');
            } else if (statusCode === 401) {
              console.error('⚠️ Translation failed (401): Invalid API key. Message will be sent without translation.');
            } else {
              console.error('⚠️ Translation failed, saving message without translation:', errorMessage);
            }
            // Continue without translation - message will be sent in original language
          }
        } else {
          console.log('ℹ️ Socket translation skipped: receiver has no preferred language set');
        }

        // Create message
        const message = new Message({
          sender: socket.userId,
          receiver: receiverId,
          content,
          messageType,
          translatedContent,
          originalLanguage: originalLang,
          translatedLanguage: translatedLang
        });

        await message.save();
        await message.populate('sender', 'username user_id');
        await message.populate('receiver', 'username user_id');

        console.log('💾 Message saved to database via socket:', {
          messageId: message._id,
          content: message.content,
          translatedContent: message.translatedContent,
          originalLanguage: message.originalLanguage,
          translatedLanguage: message.translatedLanguage,
          hasTranslation: !!message.translatedContent
        });

        // Update conversation
        await this.updateConversation(socket.userId, receiverId, message);

        // Emit to sender (confirmation)
        socket.emit('message_sent', {
          messageId: message._id,
          timestamp: message.timestamp,
          status: 'sent'
        });

        console.log('✅ Message sent confirmation emitted to sender');

        // Check if receiver is online and broadcast
        const isReceiverOnline = this.isUserOnline(receiverId);
        console.log('👤 Receiver online status:', isReceiverOnline);
        console.log('👤 Current user sockets:', Array.from(this.userSockets.keys()));
        console.log('👤 Receiver ID:', receiverId);
        console.log('👤 User sockets for receiver:', this.userSockets.get(receiverId));

        if (isReceiverOnline) {
          // Only broadcast to receiver if they are different from sender
          if (receiverId !== socket.userId) {
            console.log('📨 Broadcasting message to user:', receiverId);
            const messagePayload = {
              message: {
                id: message._id,
                sender: {
                  id: message.sender._id,
                  username: message.sender.username
                },
                content: message.content,
                messageType: message.messageType,
                timestamp: message.timestamp,
                translatedContent: message.translatedContent,
                originalLanguage: message.originalLanguage,
                translatedLanguage: message.translatedLanguage
              }
            };
            console.log('📨 Message payload being broadcast:', {
              hasTranslation: !!messagePayload.message.translatedContent,
              translatedContent: messagePayload.message.translatedContent,
              originalLanguage: messagePayload.message.originalLanguage,
              translatedLanguage: messagePayload.message.translatedLanguage
            });
            this.broadcastToUser(receiverId, 'new_message', messagePayload);
            console.log('📨 Message broadcasted to online receiver');
          } else {
            console.log('📨 Receiver is the same as sender, skipping broadcast to prevent duplicates');
          }
        } else {
          console.log('📴 Receiver is offline, message will be delivered when they come online');
        }

        // Mark as delivered
        message.markAsDelivered(receiverId);
        await message.save();

        console.log('✅ Message processing completed successfully');

      } catch (error) {
        console.error('❌ Error sending message:', error);
        socket.emit('message_error', { 
          message: 'Failed to send message',
          error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
      }
    });

    // Handle typing indicators
    socket.on('typing_start', async (data) => {
      try {
        const { receiverId } = data;
        
        // Notify receiver
        this.broadcastToUser(receiverId, 'user_typing', {
          userId: socket.userId,
          username: socket.user.username,
          isTyping: true
        });

      } catch (error) {
        console.error('Error handling typing start:', error);
      }
    });

    socket.on('typing_stop', async (data) => {
      try {
        const { receiverId } = data;
        
        // Notify receiver
        this.broadcastToUser(receiverId, 'user_typing', {
          userId: socket.userId,
          username: socket.user.username,
          isTyping: false
        });

      } catch (error) {
        console.error('Error handling typing stop:', error);
      }
    });

    // Handle message read receipts
    socket.on('mark_message_read', async (data) => {
      try {
        const { messageId } = data;
        
        const message = await Message.findById(messageId);
        if (!message) {
          socket.emit('read_error', { message: 'Message not found' });
          return;
        }

        // Mark as read
        message.markAsRead(socket.userId);
        await message.save();

        // Notify sender
        this.broadcastToUser(message.sender.toString(), 'message_read', {
          messageId,
          readBy: socket.userId,
          readAt: new Date()
        });

      } catch (error) {
        console.error('Error marking message as read:', error);
        socket.emit('read_error', { message: 'Failed to mark message as read' });
      }
    });
  }

  async updateConversation(senderId, receiverId, message) {
    try {
      // Find or create conversation
      let conversation = await Conversation.findOne({
        participants: { $all: [senderId, receiverId] }
      });

      if (!conversation) {
        conversation = new Conversation({
          participants: [senderId, receiverId],
          last_message: {
            content: message.content,
            sender: message.sender,
            timestamp: message.timestamp,
            message_type: message.messageType
          }
        });
        console.log('📝 Created new conversation');
      } else {
        conversation.last_message = {
          content: message.content,
          sender: message.sender,
          timestamp: message.timestamp,
          message_type: message.messageType
        };
        console.log('📝 Updated existing conversation');
      }

      // Increment unread count for receiver
      conversation.incrementUnreadCount(receiverId);
      await conversation.save();
      console.log('✅ Conversation updated successfully');

    } catch (error) {
      console.error('❌ Error updating conversation:', error);
      throw error;
    }
  }

  async notifyContactsOnlineStatus(userId, status) {
    try {
      const user = await User.findById(userId).populate('contacts');
      if (!user || !user.contacts) return;

      const contactIds = user.contacts.map(contact => contact._id);
      
      // Notify all online contacts
      for (const contactId of contactIds) {
        const contactSockets = this.userSockets.get(contactId.toString());
        if (contactSockets && contactSockets.size > 0) {
          contactSockets.forEach(socketId => {
            this.io.to(socketId).emit('user_status_change', {
              userId,
              username: user.username,
              status,
              timestamp: new Date()
            });
          });
        }
      }
    } catch (error) {
      console.error('Error notifying contacts:', error);
    }
  }

  async handleDisconnection(socket) {
    try {
      console.log(`👋 User ${socket.userId} disconnected from socket ${socket.id}`);
      
      // Remove from connected users
      this.connectedUsers.delete(socket.id);
      
      if (this.userSockets.has(socket.userId)) {
        this.userSockets.get(socket.userId).delete(socket.id);
        
        // If no more sockets for this user, mark as offline
        if (this.userSockets.get(socket.userId).size === 0) {
          console.log(`📴 User ${socket.userId} is now offline (no more sockets)`);
          this.userSockets.delete(socket.userId);
          await this.notifyContactsOnlineStatus(socket.userId, 'offline');
        } else {
          console.log(`📱 User ${socket.userId} still has ${this.userSockets.get(socket.userId).size} other sockets`);
        }
      }

    } catch (error) {
      console.error('Error handling disconnection:', error);
    }
  }

  // Broadcast to specific user
  broadcastToUser(userId, event, data) {
    console.log(`📡 Broadcasting ${event} to user ${userId}`);
    console.log(`📡 Current userSockets map:`, this.userSockets);
    const userSockets = this.userSockets.get(userId);
    if (userSockets) {
      console.log(`📡 Found ${userSockets.size} sockets for user ${userId}`);
      console.log(`📡 Socket IDs:`, Array.from(userSockets));
      userSockets.forEach(socketId => {
        console.log(`📡 Emitting to socket ${socketId}`);
        this.io.to(socketId).emit(event, data);
      });
    } else {
      console.log(`❌ No sockets found for user ${userId}`);
      console.log(`❌ Available users:`, Array.from(this.userSockets.keys()));
    }
  }

  // Get online users
  getOnlineUsers() {
    return Array.from(this.userSockets.keys());
  }

  // Check if user is online
  isUserOnline(userId) {
    return this.userSockets.has(userId);
  }

  // Get the IO instance for external use
  getIOInstance() {
    return this.io;
  }

  // Public methods for external use
  getServer() {
    return this.server;
  }

  getIO() {
    return this.io;
  }
}

module.exports = SocketServer;
