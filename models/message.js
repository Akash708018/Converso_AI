const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  room: { type: mongoose.Schema.Types.ObjectId, ref: "Room" }, // Optional for room-based messages
  content: { type: String, required: true },
  messageType: { 
    type: String, 
    enum: ["text", "image", "file", "voice", "video", "system"], 
    default: "text" 
  },
  timestamp: { type: Date, default: Date.now },
  isRead: { type: Boolean, default: false },
  readBy: [{ 
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    readAt: { type: Date, default: Date.now }
  }],
  deliveredTo: [{ 
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    deliveredAt: { type: Date, default: Date.now }
  }],
  replyTo: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Message" 
  }, // For reply messages
  edited: { 
    type: Boolean, 
    default: false 
  },
  editedAt: Date,
  deleted: { 
    type: Boolean, 
    default: false 
  },
  deletedAt: Date,
  reactions: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    emoji: String,
    timestamp: { type: Date, default: Date.now }
  }],
  // Translation fields
  translatedContent: { type: String, default: null },
  originalLanguage: { type: String, default: "en" },
  translatedLanguage: { type: String, default: "en" },
  // File attachments
  attachments: [{
    filename: String,
    originalName: String,
    mimeType: String,
    size: Number,
    url: String,
    thumbnail: String
  }],
  // Voice message specific
  voiceDuration: Number, // in seconds
  // Location data
  location: {
    latitude: Number,
    longitude: Number,
    address: String
  }
});

// Index for efficient queries
messageSchema.index({ sender: 1, receiver: 1 });
messageSchema.index({ room: 1, timestamp: -1 });
messageSchema.index({ timestamp: -1 });
messageSchema.index({ isRead: 1 });

// Update timestamp on save
messageSchema.pre("save", function(next) {
  if (this.isModified("content") && !this.isNew) {
    this.edited = true;
    this.editedAt = new Date();
  }
  next();
});

// Method to mark as read by a user
messageSchema.methods.markAsRead = function(userId) {
  const existingRead = this.readBy.find(read => 
    read.user.toString() === userId.toString()
  );
  
  if (!existingRead) {
    this.readBy.push({ user: userId, readAt: new Date() });
    this.isRead = true;
  }
};

// Method to mark as delivered to a user
messageSchema.methods.markAsDelivered = function(userId) {
  const existingDelivery = this.deliveredTo.find(delivery => 
    delivery.user.toString() === userId.toString()
  );
  
  if (!existingDelivery) {
    this.deliveredTo.push({ user: userId, deliveredAt: new Date() });
  }
};

// Method to add reaction
messageSchema.methods.addReaction = function(userId, emoji) {
  // Remove existing reaction from this user
  this.reactions = this.reactions.filter(
    reaction => reaction.user.toString() !== userId.toString()
  );
  
  // Add new reaction
  this.reactions.push({ user: userId, emoji, timestamp: new Date() });
};

// Method to remove reaction
messageSchema.methods.removeReaction = function(userId) {
  this.reactions = this.reactions.filter(
    reaction => reaction.user.toString() !== userId.toString()
  );
};

// Method to soft delete
messageSchema.methods.softDelete = function() {
  this.deleted = true;
  this.deletedAt = new Date();
};

// Virtual for message status
messageSchema.virtual("status").get(function() {
  if (this.deleted) return "deleted";
  if (this.edited) return "edited";
  return "sent";
});

const Message = mongoose.models.Message || mongoose.model("Message", messageSchema);

module.exports = Message;
