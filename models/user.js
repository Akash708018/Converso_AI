import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema({
  user_id: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone_number: { type: String, unique: true, sparse: true }, // ensure unique phone number, but not required
  contacts: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // Array of contacts
  preferred_language: { type: String, default: "en" },
  password_hash: { type: String, required: true },
  status: { type: String, default: "offline" },
  avatar_url: { type: String, default: null },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
});

// Password hashing middleware (same as before)
userSchema.pre("save", async function (next) {
  if (!this.isModified("password_hash")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password_hash = await bcrypt.hash(this.password_hash, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password_hash);
};

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
