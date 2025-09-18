import mongoose from "mongoose";

export const connectDB = async () => {
  try {
    const { connection } = await mongoose.connect(process.env.MONGODB_URI, {
      dbName: "ConversoAI",
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Connected to MongoDB:", connection.host);
  } catch (error) {
    console.log("Failed To Connect With Database", error);
    throw error;
  }
};