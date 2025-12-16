# WhatsApp Backend with WebSocket & MongoDB

A real-time messaging backend system with WebSocket (Socket.IO) for two-way communication and MongoDB for persistent message storage.

## 🚀 Features

- ✅ Real-time bidirectional WebSocket communication
- ✅ MongoDB storage for users, chats, and messages
- ✅ Message status tracking (SENT, DELIVERED, READ)
- ✅ Online/offline user status
- ✅ Typing indicators
- ✅ Private one-on-one chats
- ✅ RESTful API endpoints
- ✅ Test client web interface

## 📋 Prerequisites

Before running the application, ensure you have:

1. **Node.js** (v14 or higher) - [Download](https://nodejs.org/)
2. **MongoDB** (v4.4 or higher) - [Download](https://www.mongodb.com/try/download/community)
   - Or MongoDB Compass for GUI management

## 🛠️ Installation

### Step 1: Install MongoDB

**Option A: Using MongoDB Compass (Recommended for beginners)**
1. Download and install [MongoDB Compass](https://www.mongodb.com/try/download/compass)
2. Open MongoDB Compass
3. Connect to `mongodb://localhost:27017`
4. The database `whatsapp_db` will be created automatically

**Option B: Using MongoDB Server**
```bash
# Windows (using chocolatey)
choco install mongodb

# Or download from https://www.mongodb.com/try/download/community
# After installation, start MongoDB service
```

### Step 2: Install Node.js Dependencies

```bash
# Navigate to backend directory
cd e:\System_Design\Day1\whatsapp_design\backend

# Install dependencies
npm install
```

### Step 3: Configure Environment

The `.env` file is already created with default settings:
```env
MONGODB_URI=mongodb://localhost:27017/whatsapp_db
PORT=3000
```

## 🎯 Running the Application

### Start the Server

```bash
# Development mode (with auto-restart)
npm run dev

# Or production mode
npm start
```

You should see:
```
✅ MongoDB Connected Successfully
🚀 Server running on http://localhost:3000
🔌 WebSocket server is ready
```

### Access the Test Client

1. Open your browser and go to: **http://localhost:3000**
2. Open **multiple browser tabs** or windows to test real-time communication
3. In each tab:
   - Enter a unique User ID (e.g., `user1`, `user2`)
   - Enter a name
   - Click "Connect"

### Test Real-Time Messaging

1. **Tab 1**: Login as `user1` with name "Alice"
2. **Tab 2**: Login as `user2` with name "Bob"
3. In Tab 1: Click on "Bob (user2)" in the chat list
4. Type and send messages
5. Watch them appear in real-time in Tab 2!

## 📡 WebSocket Events

### Client → Server

| Event | Data | Description |
|-------|------|-------------|
| `join` | `userId` | User connects and goes online |
| `send-message` | `{chatId, senderId, receiverId, content, messageType}` | Send a message |
| `message-delivered` | `{messageId, receiverId}` | Mark message as delivered |
| `message-read` | `{messageId}` | Mark message as read |
| `typing` | `{senderId, receiverId, chatId}` | User is typing |
| `stop-typing` | `{senderId, receiverId, chatId}` | User stopped typing |

### Server → Client

| Event | Data | Description |
|-------|------|-------------|
| `receive-message` | `{messageId, chatId, senderId, content, status, timestamp}` | Receive new message |
| `message-sent` | `{messageId, chatId, status, timestamp}` | Confirmation of sent message |
| `message-status-updated` | `{messageId, status}` | Message status changed |
| `user-typing` | `{senderId, chatId}` | Someone is typing |
| `user-stop-typing` | `{senderId, chatId}` | Typing stopped |
| `user-online` | `{userId}` | User came online |
| `user-offline` | `{userId}` | User went offline |
| `online-users` | `[userIds]` | List of online users |

## 🔌 REST API Endpoints

### Users

**Create/Get User**
```http
POST /api/users
Content-Type: application/json

{
  "userId": "user1",
  "name": "Alice",
  "phoneNumber": "+1234567890",
  "profilePicture": "alice.jpg",
  "aboutInfo": "Hey there!"
}
```

**Get User by ID**
```http
GET /api/users/:userId
```

**Get User's Chats**
```http
GET /api/users/:userId/chats
```

### Chats

**Create/Get Chat**
```http
POST /api/chats
Content-Type: application/json

{
  "user1": "user1",
  "user2": "user2"
}
```

**Get Chat Messages**
```http
GET /api/chats/:chatId/messages
```

## 🗄️ MongoDB Schema

### Users Collection
```javascript
{
  userId: String (unique),
  name: String,
  phoneNumber: String (unique),
  profilePicture: String,
  aboutInfo: String,
  isOnline: Boolean,
  lastSeen: Date,
  timestamps: true
}
```

### Chats Collection
```javascript
{
  participants: [String],
  chatType: 'private' | 'group',
  chatName: String,
  lastMessage: String,
  lastMessageTime: Date,
  timestamps: true
}
```

### Messages Collection
```javascript
{
  chatId: ObjectId,
  senderId: String,
  receiverId: String,
  content: String,
  messageType: 'text' | 'image' | 'video' | 'audio' | 'document',
  status: 'SENT' | 'DELIVERED' | 'READ',
  timestamp: Date,
  timestamps: true
}
```

## 📊 View Data in MongoDB Compass

1. Open MongoDB Compass
2. Connect to `mongodb://localhost:27017`
3. Select database: `whatsapp_db`
4. Browse collections:
   - `users` - All registered users
   - `chats` - All chat conversations
   - `messages` - All messages

## 🧪 Testing with Postman

Import and test the REST API endpoints:

**Create User**
```bash
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"userId":"user1","name":"Alice","phoneNumber":"+1234567890"}'
```

**Create Chat**
```bash
curl -X POST http://localhost:3000/api/chats \
  -H "Content-Type: application/json" \
  -d '{"user1":"user1","user2":"user2"}'
```

## 🎨 Architecture

```
┌─────────────┐         WebSocket (Socket.IO)         ┌─────────────┐
│   Client 1  │◄──────────────────────────────────────►│   Server    │
└─────────────┘                                        │             │
                                                       │  (Node.js)  │
┌─────────────┐         WebSocket (Socket.IO)         │             │
│   Client 2  │◄──────────────────────────────────────►│   Express   │
└─────────────┘                                        │             │
                                                       │  Socket.IO  │
┌─────────────┐            REST API                    │             │
│  Postman    │◄──────────────────────────────────────►└─────────────┘
└─────────────┘                                               │
                                                              │
                                                              ▼
                                                       ┌─────────────┐
                                                       │   MongoDB   │
                                                       │             │
                                                       │  whatsapp_db│
                                                       └─────────────┘
```

## 🚨 Troubleshooting

**MongoDB Connection Error:**
```
Error: connect ECONNREFUSED 127.0.0.1:27017
```
- Ensure MongoDB is running
- Check MongoDB Compass connection
- Verify MONGODB_URI in `.env` file

**Port Already in Use:**
```
Error: listen EADDRINUSE: address already in use :::3000
```
- Change PORT in `.env` file
- Or kill the process using port 3000

**Socket Connection Failed:**
- Check if server is running
- Verify WebSocket port (default: 3000)
- Check browser console for errors

## 📝 Code Structure

```
backend/
├── models/
│   ├── User.js          # User schema
│   ├── Chat.js          # Chat schema
│   └── Message.js       # Message schema
├── public/
│   └── index.html       # Test client interface
├── server.js            # Main server file
├── package.json         # Dependencies
└── .env                 # Environment variables
```

## 🔐 Security Notes

For production deployment, consider:
- Add authentication (JWT tokens)
- Implement rate limiting
- Add input validation and sanitization
- Use HTTPS/WSS for encrypted connections
- Set proper CORS policies
- Add environment-specific configs

## 📚 Dependencies

- **express** - Web framework
- **socket.io** - WebSocket library
- **mongoose** - MongoDB ODM
- **cors** - Cross-origin resource sharing
- **dotenv** - Environment variables

## 🤝 Contributing

Feel free to enhance this project by adding:
- User authentication
- Group chats
- File/image sharing
- Message encryption
- Push notifications
- Video/voice calls

## 📄 License

This is a learning project for system design practice.



**Made with ❤️ for System Design Practice**

# whatsapp_webapplication
