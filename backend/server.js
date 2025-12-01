const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();
const User = require('./models/User');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files for uploads
app.use('/uploads', express.static('uploads'));

// Socket.io for real-time seat locking and community chat
const seatLocks = new Map(); // showId-seatId -> { userId, timestamp }

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Seat locking events
  socket.on('lock-seat', ({ showId, seatId, userId }) => {
    const lockKey = `${showId}-${seatId}`;
    const existingLock = seatLocks.get(lockKey);
    
    if (!existingLock || Date.now() - existingLock.timestamp > 300000) { // 5 min expiry
      seatLocks.set(lockKey, { userId, timestamp: Date.now() });
      socket.join(`show-${showId}`);
      io.to(`show-${showId}`).emit('seat-locked', { showId, seatId, userId });
    }
  });

  socket.on('unlock-seat', ({ showId, seatId }) => {
    const lockKey = `${showId}-${seatId}`;
    seatLocks.delete(lockKey);
    socket.to(`show-${showId}`).emit('seat-unlocked', { showId, seatId });
  });

  // Community chat events
  socket.on('join-community', ({ name }) => {
    const safeName = name || 'Guest';
    socket.join('community');
    io.to('community').emit('community-system', {
      name: 'QuickShow',
      text: `${safeName} joined the community chat`,
      createdAt: new Date().toISOString(),
    });
  });

  socket.on('community-message', (message) => {
    if (!message || typeof message.text !== 'string') return;
    const safeMessage = {
      name: message.name || 'User',
      text: message.text.slice(0, 500),
      createdAt: message.createdAt || new Date().toISOString(),
    };
    io.to('community').emit('community-message', safeMessage);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/movies', require('./routes/movies'));
app.use('/api/events', require('./routes/events'));
app.use('/api/cinemas', require('./routes/cinemas'));
app.use('/api/shows', require('./routes/shows'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/event-bookings', require('./routes/eventBookings'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'QuickShow API is running' });
});

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/quickshow')
  .then(async () => {
    console.log('✅ MongoDB Connected');

    // Ensure default admin user exists
    try {
      const adminEmail = 'admin@gmail.com';
      const adminPassword = '123456';

      let adminUser = await User.findOne({ email: adminEmail });

      if (!adminUser) {
        adminUser = new User({
          name: 'Admin',
          email: adminEmail,
          password: adminPassword,
          role: 'admin',
          city: 'Mumbai'
        });
        await adminUser.save();
        console.log('👑 Default admin user created:', adminEmail);
      } else {
        // Ensure the user has admin role and known password
        adminUser.role = 'admin';
        adminUser.password = adminPassword;
        await adminUser.save();
        console.log('👑 Default admin user updated:', adminEmail);
      }
    } catch (err) {
      console.error('❌ Error ensuring default admin user:', err);
    }
  })
  .catch(err => console.error('❌ MongoDB Error:', err));

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

module.exports = { io };

