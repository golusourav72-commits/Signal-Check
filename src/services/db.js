const { MongoClient } = require("mongodb");

// The app still works without MongoDB: reviews and stats are simply turned off.
async function connectDB(uri) {
  if (!uri) {
    console.warn("MONGODB_URI not set — reviews and usage stats are disabled.");
    return null;
  }
  try {
    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db("signalcheck");
    await db.collection("reviews").createIndex({ createdAt: -1 });
    await db.collection("reviews").createIndex({ email: 1 }, { unique: true });
    await db.collection("scans").createIndex({ createdAt: -1 });
    console.log("Connected to MongoDB — reviews and usage stats enabled.");
    return db;
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    return null;
  }
}

module.exports = { connectDB };
