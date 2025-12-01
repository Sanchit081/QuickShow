const express = require('express');
const { protect, admin } = require('../middleware/auth');
const Movie = require('../models/Movie');
const Cinema = require('../models/Cinema');
const Show = require('../models/Show');
const Booking = require('../models/Booking');
const User = require('../models/User');
const multer = require('multer');
const path = require('path');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({ storage });

// ========== MOVIES MANAGEMENT ==========

// @route   POST /api/admin/movies
// @desc    Create movie
router.post('/movies', protect, admin, upload.fields([
  { name: 'poster', maxCount: 1 },
  { name: 'banner', maxCount: 1 }
]), async (req, res) => {
  try {
    const movieData = req.body;
    if (req.files?.poster) {
      movieData.poster = `/uploads/${req.files.poster[0].filename}`;
    }
    if (req.files?.banner) {
      movieData.banner = `/uploads/${req.files.banner[0].filename}`;
    }

    const movie = await Movie.create(movieData);
    res.status(201).json({ success: true, movie });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/admin/movies/:id
// @desc    Update movie
router.put('/movies/:id', protect, admin, upload.fields([
  { name: 'poster', maxCount: 1 },
  { name: 'banner', maxCount: 1 }
]), async (req, res) => {
  try {
    const movieData = req.body;
    if (req.files?.poster) {
      movieData.poster = `/uploads/${req.files.poster[0].filename}`;
    }
    if (req.files?.banner) {
      movieData.banner = `/uploads/${req.files.banner[0].filename}`;
    }

    const movie = await Movie.findByIdAndUpdate(req.params.id, movieData, { new: true });
    res.json({ success: true, movie });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/admin/movies/:id
// @desc    Delete movie
router.delete('/movies/:id', protect, admin, async (req, res) => {
  try {
    await Movie.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Movie deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ========== CINEMAS MANAGEMENT ==========

// @route   POST /api/admin/cinemas
// @desc    Create cinema
router.post('/cinemas', protect, admin, async (req, res) => {
  try {
    const cinema = await Cinema.create(req.body);
    res.status(201).json({ success: true, cinema });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/admin/cinemas/:id
// @desc    Update cinema
router.put('/cinemas/:id', protect, admin, async (req, res) => {
  try {
    const cinema = await Cinema.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json({ success: true, cinema });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/admin/cinemas/:id
// @desc    Delete cinema
router.delete('/cinemas/:id', protect, admin, async (req, res) => {
  try {
    await Cinema.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Cinema deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ========== SHOWS MANAGEMENT ==========

// @route   POST /api/admin/shows
// @desc    Create show
router.post('/shows', protect, admin, async (req, res) => {
  try {
    const { movieId, cinemaId, date, time, seatPricing } = req.body;
    
    const cinema = await Cinema.findById(cinemaId);
    if (!cinema) {
      return res.status(404).json({ message: 'Cinema not found' });
    }

    const inferSeatClass = (rowLabel) => {
      const row = (rowLabel || '').toUpperCase();
      const priorityRows = ['A', 'B'];
      const goldRows = ['C', 'D', 'E'];
      if (priorityRows.includes(row)) return 'platinum';
      if (goldRows.includes(row)) return 'gold';
      return 'silver';
    };

    // Initialize seats based on cinema layout
    const seats = [];
    if (cinema.seatLayout && cinema.seatLayout.seats) {
      cinema.seatLayout.seats.forEach(seat => {
        seats.push({
          row: seat.row,
          number: seat.number,
          class: seat.class || inferSeatClass(seat.row),
          status: 'available'
        });
      });
    }

    const show = await Show.create({
      movieId,
      cinemaId,
      date,
      time,
      seatPricing: seatPricing || {
        platinum: 400,
        gold: 250,
        silver: 180
      },
      seats,
      totalSeats: seats.length,
      availableSeats: seats.length
    });

    await Cinema.findByIdAndUpdate(cinemaId, {
      $push: { shows: show._id }
    });

    res.status(201).json({ success: true, show });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ========== BOOKINGS MANAGEMENT ==========

// @route   GET /api/admin/bookings
// @desc    Get all bookings
router.get('/bookings', protect, admin, async (req, res) => {
  try {
    const bookings = await Booking.find()
      .populate('userId', 'name email')
      .populate({
        path: 'showId',
        populate: [
          { path: 'movieId' },
          { path: 'cinemaId' }
        ]
      })
      .sort({ createdAt: -1 });

    res.json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/admin/bookings/:id/cancel
// @desc    Cancel booking
router.put('/bookings/:id/cancel', protect, admin, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    booking.paymentStatus = 'refunded';
    await booking.save();

    // Free up seats
    const show = await Show.findById(booking.showId);
    booking.seats.forEach(seat => {
      const seatIndex = show.seats.findIndex(
        s => s.row === seat.row && s.number === seat.number
      );
      if (seatIndex > -1) {
        show.seats[seatIndex].status = 'available';
      }
    });
    await show.save();

    res.json({ success: true, booking });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ========== USERS MANAGEMENT ==========

// @route   GET /api/admin/users
// @desc    Get all users
router.get('/users', protect, admin, async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/admin/users/:id/block
// @desc    Block/Unblock user
router.put('/users/:id/block', protect, admin, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isBlocked = !user.isBlocked;
    await user.save();

    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// ========== ANALYTICS ==========

// @route   GET /api/admin/analytics
// @desc    Get analytics
router.get('/analytics', protect, admin, async (req, res) => {
  try {
    const totalBookings = await Booking.countDocuments();
    const totalRevenue = await Booking.aggregate([
      { $match: { paymentStatus: 'completed' } },
      { $group: { _id: null, total: { $sum: '$amountPaid' } } }
    ]);

    const monthlyBookings = await Booking.aggregate([
      { $match: { paymentStatus: 'completed' } },
      {
        $group: {
          _id: { $month: '$createdAt' },
          count: { $sum: 1 },
          revenue: { $sum: '$amountPaid' }
        }
      }
    ]);

    const popularMovies = await Booking.aggregate([
      { $match: { paymentStatus: 'completed' } },
      { $group: { _id: '$showId', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'shows',
          localField: '_id',
          foreignField: '_id',
          as: 'show'
        }
      },
      { $unwind: '$show' },
      {
        $lookup: {
          from: 'movies',
          localField: 'show.movieId',
          foreignField: '_id',
          as: 'movie'
        }
      },
      { $unwind: '$movie' }
    ]);

    const totalUsers = await User.countDocuments();
    const newUsers = await User.countDocuments({
      createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
    });

    res.json({
      success: true,
      analytics: {
        totalBookings,
        totalRevenue: totalRevenue[0]?.total || 0,
        monthlyBookings,
        popularMovies,
        totalUsers,
        newUsers
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

