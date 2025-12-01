const express = require('express');
const Movie = require('../models/Movie');
const { protect } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({ storage });

// @route   GET /api/movies
// @desc    Get all movies with filters
router.get('/', async (req, res) => {
  try {
    const { genre, language, search, nowShowing, comingSoon, city } = req.query;
    let query = {};

    if (genre) query.genres = { $in: [genre] };
    if (language) query.languages = { $in: [language] };
    if (nowShowing === 'true') query.isNowShowing = true;
    if (comingSoon === 'true') query.isComingSoon = true;
    if (search) {
      query.$text = { $search: search };
    }

    const movies = await Movie.find(query).sort({ releaseDate: -1 });
    res.json({ success: true, count: movies.length, movies });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/movies/:id
// @desc    Get movie by ID
router.get('/:id', async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) {
      return res.status(404).json({ message: 'Movie not found' });
    }
    res.json({ success: true, movie });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/movies/:id/reviews
// @desc    Add review to movie
router.post('/:id/reviews', protect, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const movie = await Movie.findById(req.params.id);
    
    if (!movie) {
      return res.status(404).json({ message: 'Movie not found' });
    }

    movie.reviews.push({
      userId: req.user._id,
      rating,
      comment
    });

    // Recalculate average rating
    const totalRating = movie.reviews.reduce((sum, review) => sum + review.rating, 0);
    movie.rating = (totalRating / movie.reviews.length).toFixed(1);

    await movie.save();
    res.json({ success: true, movie });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/movies/:id/wishlist
// @desc    Add/Remove movie from wishlist
router.post('/:id/wishlist', protect, async (req, res) => {
  try {
    const user = req.user;
    const movieId = req.params.id;

    const index = user.wishlist.findIndex((id) => String(id) === String(movieId));
    if (index > -1) {
      user.wishlist.splice(index, 1);
      await user.save();
      res.json({ success: true, message: 'Removed from wishlist', inWishlist: false });
    } else {
      user.wishlist.push(movieId);
      await user.save();
      res.json({ success: true, message: 'Added to wishlist', inWishlist: true });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;


