require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

const User = require('./models/User');
const Chat = require('./models/Chat');
const Message = require('./models/Message');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Avoid buffering operations when the DB is down; fail fast instead
mongoose.set('bufferCommands', false);
mongoose.set('strictQuery', true);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/whatsapp_db';

async function connectToDatabase() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 10000,
      family: 4
    });
    console.log('✅ MongoDB Connected Successfully');
  } catch (err) {
    console.error('❌ MongoDB Connection Error:', err?.message || err);
    throw err;
  }
}

function ensureDbReady(socket, next) {
  if (mongoose.connection.readyState !== 1) {
    return next(new Error('Database not connected'));
  }
  return next();
}

io.use((socket, next) => ensureDbReady(socket, next));

// Store active socket connections
const activeUsers = new Map(); // userId -> socketId

// REST API Routes
app.get('/', (req, res) => {
  res.send('WhatsApp Backend Server is Running! 🚀');
});

// Create or get user
app.post('/api/users', async (req, res) => {
  try {
    const { userId, name, phoneNumber, profilePicture, aboutInfo } = req.body;
    
    let user = await User.findOne({ userId });
    
    if (!user) {
      user = new User({
        userId,
        name,
        phoneNumber,
        profilePicture,
        aboutInfo
      });
      await user.save();
    }
    
    res.status(201).json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get user by ID
app.get('/api/users/:userId', async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.userId });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get or create chat between two users
app.post('/api/chats', async (req, res) => {
  try {
    const { user1, user2 } = req.body;
    
    // Find existing chat
    let chat = await Chat.findOne({
      participants: { $all: [user1, user2] },
      chatType: 'private'
    });
    
    if (!chat) {
      chat = new Chat({
        participants: [user1, user2],
        chatType: 'private'
      });
      await chat.save();
    }
    
    res.status(201).json({ success: true, chat });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get chat messages
app.get('/api/chats/:chatId/messages', async (req, res) => {
  try {
    const messages = await Message.find({ chatId: req.params.chatId })
      .sort({ timestamp: 1 })
      .limit(100);
    
    res.json({ success: true, messages });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get user's chats
app.get('/api/users/:userId/chats', async (req, res) => {
  try {
    const chats = await Chat.find({
      participants: req.params.userId
    }).sort({ lastMessageTime: -1 });
    
    res.json({ success: true, chats });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// WebSocket Connection Handling
io.on('connection', (socket) => {
  console.log('🔌 New client connected:', socket.id);

  // User joins with their userId
  socket.on('join', async (userId) => {
    try {
      socket.userId = userId;
      activeUsers.set(userId, socket.id);
      
      // Update user status to online
      await User.findOneAndUpdate(
        { userId },
        { isOnline: true, lastSeen: new Date() }
      );
      
      console.log(`✅ User ${userId} joined with socket ${socket.id}`);
      
      // Notify others that user is online
      socket.broadcast.emit('user-online', { userId });
      
      // Send active users list to newly joined user
      const onlineUsers = Array.from(activeUsers.keys());
      socket.emit('online-users', onlineUsers);
    } catch (error) {
      console.error('Error in join:', error);
    }
  });

  // Send message
  socket.on('send-message', async (data) => {
    try {
      const { chatId, senderId, receiverId, content, messageType = 'text' } = data;
      
      // Save message to MongoDB
      const message = new Message({
        chatId,
        senderId,
        receiverId,
        content,
        messageType,
        status: 'SENT'
      });
      
      await message.save();
      
      // Update chat's last message
      await Chat.findByIdAndUpdate(chatId, {
        lastMessage: content,
        lastMessageTime: new Date()
      });
      
      // Check if receiver is online
      const receiverSocketId = activeUsers.get(receiverId);
      
      if (receiverSocketId) {
        // Receiver is online - deliver message
        message.status = 'DELIVERED';
        await message.save();
        
        io.to(receiverSocketId).emit('receive-message', {
          messageId: message._id,
          chatId,
          senderId,
          receiverId,
          content,
          messageType,
          status: 'DELIVERED',
          timestamp: message.timestamp
        });
      }
      
      // Confirm to sender
      socket.emit('message-sent', {
        messageId: message._id,
        chatId,
        status: message.status,
        timestamp: message.timestamp
      });
      
      console.log(`📨 Message sent from ${senderId} to ${receiverId}`);
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('message-error', { error: error.message });
    }
  });

  // Mark message as delivered
  socket.on('message-delivered', async (data) => {
    try {
      const { messageId, receiverId } = data;
      
      await Message.findByIdAndUpdate(messageId, {
        status: 'DELIVERED'
      });
      
      // Notify sender about delivery
      const message = await Message.findById(messageId);
      const senderSocketId = activeUsers.get(message.senderId);
      
      if (senderSocketId) {
        io.to(senderSocketId).emit('message-status-updated', {
          messageId,
          status: 'DELIVERED'
        });
      }
    } catch (error) {
      console.error('Error marking delivered:', error);
    }
  });

  // Mark message as read
  socket.on('message-read', async (data) => {
    try {
      const { messageId } = data;
      
      await Message.findByIdAndUpdate(messageId, {
        status: 'READ'
      });
      
      // Notify sender about read status
      const message = await Message.findById(messageId);
      const senderSocketId = activeUsers.get(message.senderId);
      
      if (senderSocketId) {
        io.to(senderSocketId).emit('message-status-updated', {
          messageId,
          status: 'READ'
        });
      }
      
      console.log(`✅ Message ${messageId} marked as read`);
    } catch (error) {
      console.error('Error marking read:', error);
    }
  });

  // Typing indicator
  socket.on('typing', (data) => {
    const { receiverId, senderId, chatId } = data;
    const receiverSocketId = activeUsers.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('user-typing', {
        senderId,
        chatId
      });
    }
  });

  // Stop typing indicator
  socket.on('stop-typing', (data) => {
    const { receiverId, senderId, chatId } = data;
    const receiverSocketId = activeUsers.get(receiverId);
    
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('user-stop-typing', {
        senderId,
        chatId
      });
    }
  });

  // Disconnect handling
  socket.on('disconnect', async () => {
    try {
      const userId = socket.userId;
      
      if (userId) {
        activeUsers.delete(userId);
        
        // Update user status to offline
        await User.findOneAndUpdate(
          { userId },
          { isOnline: false, lastSeen: new Date() }
        );
        
        // Notify others that user is offline
        socket.broadcast.emit('user-offline', { userId });
        
        console.log(`❌ User ${userId} disconnected`);
      }
    } catch (error) {
      console.error('Error in disconnect:', error);
    }
  });
});

// Start Server only after DB is ready
async function startServer() {
  await connectToDatabase();

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`🔌 WebSocket server is ready`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err?.message || err);
  process.exit(1);
});
