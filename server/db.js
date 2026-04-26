const mongoose = require("mongoose");
const dns = require("dns");

// Local routers often block SRV record lookups; use public resolvers instead.
dns.setServers(["8.8.8.8", "1.1.1.1"]);

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is not set in environment variables");
  }
  await mongoose.connect(uri);
  console.log("MongoDB connected");
}

module.exports = { connectDB };
