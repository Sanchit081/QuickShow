const express = require('express');
const Show = require('../models/Show');
const Movie = require('../models/Movie');
const Cinema = require('../models/Cinema');

const router = express.Router();

// @route   GET /api/shows
// @desc    Get shows with filters
router.get('/', async (req, res) => {
  try {
    const { movieId, cinemaId, city, date } = req.query;
    let query = {};

    if (movieId) query.movieId = movieId;
    if (cinemaId) query.cinemaId = cinemaId;
    if (date) {
      const startDate = new Date(date);
      startDate.setHours(0, 0, 0, 0);
      const endDate = new Date(date);
      endDate.setHours(23, 59, 59, 999);
      query.date = { $gte: startDate, $lte: endDate };
    }

    let shows = await Show.find(query)
      .populate('movieId')
      .populate('cinemaId')
      .sort({ date: 1, time: 1 });

    // Filter by city if provided
    if (city) {
      shows = shows.filter(show => show.cinemaId?.city === city);
    }

    res.json({ success: true, count: shows.length, shows });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/shows/:id
// @desc    Get show by ID with seat details
router.get('/:id', async (req, res) => {
  try {
    const show = await Show.findById(req.params.id)
      .populate('movieId')
      .populate('cinemaId');
    
    if (!show) {
      return res.status(404).json({ message: 'Show not found' });
    }
    res.json({ success: true, show });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;


