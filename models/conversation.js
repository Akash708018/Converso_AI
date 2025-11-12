const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema({
  participants: [{ 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "User", 
    required: true 
  }],
  last_message: {
    content: String,
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    timestamp: { type: Date, default: Date.now },
    message_type: { 
      type: String, 
      enum: ["text", "image", "file", "voice", "video"], 
      default: "text" 
    }
  },
  unread_count: {
    type: Map,
    of: Number,
    default: new Map()
  },
  is_active: { 
    type: Boolean, 
    default: true 
  },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now }
});

// Index for efficient queries
conversationSchema.index({ participants: 1 });
conversationSchema.index({ updated_at: -1 });

// Update timestamp on save
conversationSchema.pre("save", function(next) {
  this.updated_at = new Date();
  next();
});

// Method to get unread count for a user
conversationSchema.methods.getUnreadCount = function(userId) {
  return this.unread_count.get(userId.toString()) || 0;
};

// Method to increment unread count for a user
conversationSchema.methods.incrementUnreadCount = function(userId) {
  const currentCount = this.getUnreadCount(userId);
  this.unread_count.set(userId.toString(), currentCount + 1);
};

// Method to reset unread count for a user
conversationSchema.methods.resetUnreadCount = function(userId) {
  this.unread_count.set(userId.toString(), 0);
};

// Method to check if user is participant
conversationSchema.methods.isParticipant = function(userId) {
  return this.participants.some(participant => 
    participant.toString() === userId.toString()
  );
};

const Conversation = mongoose.models.Conversation || mongoose.model("Conversation", conversationSchema);

module.exports = Conversation;
