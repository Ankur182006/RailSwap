
import mongoose from "mongoose";

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            family: 4,
            serverSelectionTimeoutMS: 10000
        });

        console.log("✅ MongoDB connected successfully");

    } catch (error) {
        console.error("❌ MongoDB connection failed:");
        console.error(error.message);

        throw error;
    }
};

export default connectDB;
