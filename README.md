# 🎬 QuickShow - Movie Ticket Booking Platform

A full-stack movie ticket booking application with real-time seat selection, payment integration, and admin dashboard.

## 🚀 Features

### Core Features
- 🎞 **Movies Module**: Browse, search, filter movies with detailed pages
- 🎭 **Events Module**: Concerts, stand-up shows, workshops
- 🎬 **Showtimes/Cinemas**: City-based listings with seat availability
- 🎫 **Ticketing System**: Real-time seat selection with payment
- 👤 **User Authentication**: JWT-based auth with Google login
- 💳 **Payment Integration**: Razorpay test mode
- 🏙 **City Selection**: Auto-detect or manual selection
- 📊 **Admin Dashboard**: Complete management system

### Premium Features
- ⚡ Real-time seat locking (Socket.io)
- 🤖 AI movie recommendations
- 🎨 Glassmorphism UI with animations
- 🌙 Dark mode support
- ✨ Smooth animations throughout

## 🛠 Tech Stack

### Backend
- Node.js + Express
- MongoDB + Mongoose
- JWT Authentication
- Razorpay SDK
- Socket.io
- Nodemailer
- Multer (file uploads)

### Frontend
- React 18
- React Router
- Redux Toolkit
- TailwindCSS
- Axios
- Socket.io Client

## 📦 Installation

1. **Clone the repository**
```bash
cd QuickShow1
```

2. **Install dependencies**
```bash
npm run install-all
```

3. **Setup environment variables**

Backend (.env):
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/quickshow
JWT_SECRET=your_secret_key
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
FRONTEND_URL=http://localhost:3000
```

4. **Create uploads directory**
```bash
mkdir backend/uploads
```

5. **Run the application**
```bash
npm run dev
```

Backend runs on `http://localhost:5000`
Frontend runs on `http://localhost:3000`

## 📁 Project Structure

```
QuickShow1/
├── backend/
│   ├── models/          # MongoDB models
│   ├── routes/          # API routes
│   ├── middleware/      # Auth middleware
│   ├── uploads/         # File uploads
│   └── server.js        # Express server
├── frontend/
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── pages/       # Page components
│   │   ├── store/       # Redux store
│   │   ├── utils/       # Utilities
│   │   └── App.js       # Main app
│   └── package.json
└── package.json
```

## 🎯 API Endpoints

### Auth
- `POST /api/auth/register` - Register user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile

### Movies
- `GET /api/movies` - Get all movies
- `GET /api/movies/:id` - Get movie details
- `POST /api/movies/:id/reviews` - Add review
- `POST /api/movies/:id/wishlist` - Toggle wishlist

### Bookings
- `GET /api/bookings` - Get user bookings
- `POST /api/bookings` - Create booking
- `PUT /api/bookings/:id/confirm` - Confirm booking

### Payments
- `POST /api/payments/create-order` - Create Razorpay order
- `POST /api/payments/verify` - Verify payment

### Admin
- `POST /api/admin/movies` - Create movie
- `GET /api/admin/analytics` - Get analytics
- And more...

## 🎨 UI Features

- Glassmorphism design
- Smooth animations
- Dark mode
- Responsive design
- Loading skeletons
- Real-time updates

## 📝 License

ISC

## 👨‍💻 Development

For development, use:
```bash
npm run dev
```

This runs both frontend and backend concurrently.


