import { io } from 'socket.io-client';

class SocketManager {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.eventListeners = new Map();
  }

  async connect(accessToken) {
    if (this.socket && this.isConnected) {
      console.log('🔌 Socket already connected, returning existing socket');
      return this.socket;
    }

    try {
      // Get the current port from the browser's location or use default
      const currentPort = typeof window !== 'undefined' ? window.location.port || '3000' : '3000';
      const serverUrl = process.env.NEXT_PUBLIC_SOCKET_URL || `http://localhost:${currentPort}`;
      
      console.log('🔌 Connecting to Socket.IO server:', serverUrl);
      console.log('🔑 Using token:', accessToken ? 'Present' : 'Missing');
      console.log('🔑 Token preview:', accessToken ? accessToken.substring(0, 50) + '...' : 'No token');
      console.log('🌐 Current URL:', typeof window !== 'undefined' ? window.location.href : 'Server side');
      console.log('🔧 Environment:', process.env.NODE_ENV);
      
      this.socket = io(serverUrl, {
        auth: {
          token: accessToken
        },
        transports: ['websocket', 'polling'],
        timeout: 20000,
        forceNew: true,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000
      });
      
      console.log('🔌 Socket.IO client created:', !!this.socket);
      console.log('🔌 Socket.IO client ID:', this.socket.id);
      console.log('🔌 Socket.IO client connected:', this.socket.connected);
      
      console.log('🔌 Socket.IO client created, setting up event listeners...');
      this.setupEventListeners();
      console.log('🔌 Socket.IO event listeners setup complete');
      
      // Add a timeout to check if connection is established
      setTimeout(() => {
        if (this.socket && !this.isConnected) {
          console.warn('⚠️ Socket.IO connection not established after 5 seconds');
          console.log('🔍 Socket state:', this.socket.connected, this.socket.id);
        }
      }, 5000);
      
      // Wait for connection to be established
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Socket connection timeout'));
        }, 10000);

        this.socket.on('connect', () => {
          clearTimeout(timeout);
          console.log('✅ Socket.IO connection established with ID:', this.socket.id);
          resolve(this.socket);
        });

        this.socket.on('connect_error', (error) => {
          clearTimeout(timeout);
          console.error('❌ Socket.IO connection error:', error);
          console.error('❌ Error details:', error.message, error.description, error.context);
          reject(error);
        });

        this.socket.on('disconnect', (reason) => {
          console.log('❌ Socket.IO disconnected during connection:', reason);
        });
      });
    } catch (error) {
      console.error('Socket connection failed:', error);
      throw error;
    }
  }

  // Setup default event listeners
  setupEventListeners() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('✅ Socket connected:', this.socket.id);
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emit('connection_status', { connected: true });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('❌ Socket disconnected:', reason);
      this.isConnected = false;
      this.emit('connection_status', { connected: false, reason });
      
      // Attempt reconnection for certain disconnect reasons
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, don't reconnect
        return;
      }
      
      this.attemptReconnect();
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ Socket connection error:', error.message);
      console.error('🔍 Error details:', error);
      this.emit('connection_error', error);
      this.attemptReconnect();
    });

    // Message events
    this.socket.on('new_message', (data) => {
      console.log('📨 Socket.IO client received new_message:', data);
      this.emit('new_message', data);
    });

    this.socket.on('message_sent', (data) => {
      this.emit('message_sent', data);
    });

    this.socket.on('message_error', (data) => {
      this.emit('message_error', data);
    });

    // Typing indicators
    this.socket.on('user_typing', (data) => {
      this.emit('user_typing', data);
    });

    // User status
    this.socket.on('user_status_change', (data) => {
      this.emit('user_status_change', data);
    });

    // Message status updates
    this.socket.on('message_read', (data) => {
      this.emit('message_read', data);
    });

    this.socket.on('message_delivered', (data) => {
      this.emit('message_delivered', data);
    });

    // Reactions
    this.socket.on('reaction_added', (data) => {
      this.emit('reaction_added', data);
    });

    // Message editing/deletion
    this.socket.on('message_edited', (data) => {
      this.emit('message_edited', data);
    });

    this.socket.on('message_deleted', (data) => {
      this.emit('message_deleted', data);
    });
  }

  // Attempt to reconnect
  attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('Max reconnection attempts reached');
      this.emit('reconnection_failed');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
    
    console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts})`);
    
    setTimeout(() => {
      if (this.socket && !this.isConnected) {
        this.socket.connect();
      }
    }, delay);
  }

  // Send message
  sendMessage(receiverId, content, messageType = 'text') {
    if (!this.socket || !this.isConnected) {
      console.error('❌ Cannot send message: Socket not connected');
      throw new Error('Socket not connected');
    }

    console.log('📤 Socket.IO client sending message to:', receiverId, 'Content:', content);
    console.log('📤 Socket.IO client connected:', this.socket.connected);
    console.log('📤 Socket.IO client ID:', this.socket.id);
    
    this.socket.emit('send_message', {
      receiverId,
      content,
      messageType
    });
    
    console.log('📤 Socket.IO client message emitted successfully');
  }

  // Typing indicators
  startTyping(receiverId) {
    if (!this.socket || !this.isConnected) return;
    
    this.socket.emit('typing_start', { receiverId });
  }

  stopTyping(receiverId) {
    if (!this.socket || !this.isConnected) return;
    
    this.socket.emit('typing_stop', { receiverId });
  }

  // Mark message as read
  markMessageAsRead(messageId) {
    if (!this.socket || !this.isConnected) return;
    
    this.socket.emit('mark_message_read', { messageId });
  }

  // Add reaction to message
  addReaction(messageId, emoji) {
    if (!this.socket || !this.isConnected) return;
    
    this.socket.emit('add_reaction', { messageId, emoji });
  }

  // Edit message
  editMessage(messageId, newContent) {
    if (!this.socket || !this.isConnected) return;
    
    this.socket.emit('edit_message', { messageId, newContent });
  }

  // Delete message
  deleteMessage(messageId) {
    if (!this.socket || !this.isConnected) return;
    
    this.socket.emit('delete_message', { messageId });
  }

  // Event listener management
  on(event, callback) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event).push(callback);
  }

  off(event, callback) {
    if (!this.eventListeners.has(event)) return;
    
    const listeners = this.eventListeners.get(event);
    const index = listeners.indexOf(callback);
    if (index > -1) {
      listeners.splice(index, 1);
    }
  }

  emit(event, data) {
    if (!this.eventListeners.has(event)) return;
    
    this.eventListeners.get(event).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in event listener for ${event}:`, error);
      }
    });
  }

  // Get connection status
  getConnectionStatus() {
    return {
      connected: this.isConnected,
      socketId: this.socket?.id,
      reconnectAttempts: this.reconnectAttempts
    };
  }

  // Disconnect
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.reconnectAttempts = 0;
    }
  }

  // Cleanup
  destroy() {
    this.disconnect();
    this.eventListeners.clear();
  }
}

// Create singleton instance
const socketManager = new SocketManager();

export default socketManager;