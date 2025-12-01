const express = require('express');
const Booking = require('../models/Booking');
const Show = require('../models/Show');
const { protect } = require('../middleware/auth');
const QRCode = require('qrcode');

const router = express.Router();

const inferSeatClass = (rowLabel = '') => {
  const row = rowLabel.toUpperCase();
  const platinumRows = ['A', 'B'];
  const goldRows = ['C', 'D', 'E'];
  if (platinumRows.includes(row)) return 'platinum';
  if (goldRows.includes(row)) return 'gold';
  return 'silver';
};

// @route   GET /api/bookings
// @desc    Get user bookings
router.get('/', protect, async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user._id })
      .populate('showId')
      .populate({
        path: 'showId',
        populate: { path: 'movieId' }
      })
      .populate({
        path: 'showId',
        populate: { path: 'cinemaId' }
      })
      .sort({ createdAt: -1 });

    res.json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/bookings/:id
// @desc    Get booking by ID
router.get('/:id', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('showId')
      .populate({
        path: 'showId',
        populate: { path: 'movieId' }
      })
      .populate({
        path: 'showId',
        populate: { path: 'cinemaId' }
      });

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (booking.userId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ success: true, booking });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/bookings
// @desc    Create booking
router.post('/', protect, async (req, res) => {
  try {
    const { showId, seats } = req.body;

    const show = await Show.findById(showId);
    if (!show) {
      return res.status(404).json({ message: 'Show not found' });
    }

    // Calculate amount
    let baseAmount = 0;
    seats.forEach(seat => {
      const seatClass = (seat.class || inferSeatClass(seat.row)).toLowerCase();
      const pricingMap = show.seatPricing || { platinum: 400, gold: 250, silver: 180 };
      baseAmount += pricingMap[seatClass] || 0;
    });

    const convenienceFee = Math.round(baseAmount * 0.02); // 2%
    const gst = Math.round(baseAmount * 0.18); // 18% GST
    const amountPaid = baseAmount + convenienceFee + gst;

    // Create booking
    const booking = await Booking.create({
      userId: req.user._id,
      showId,
      seats,
      baseAmount,
      convenienceFee,
      gst,
      amountPaid,
      paymentStatus: 'pending'
    });

    // Generate QR code
    const qrData = JSON.stringify({
      bookingId: booking._id,
      ticketNumber: booking.ticketNumber,
      showId: showId,
      seats: seats
    });

    const qrCode = await QRCode.toDataURL(qrData);
    booking.qrCode = qrCode;
    await booking.save();

    res.status(201).json({
      success: true,
      booking
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/bookings/:id/confirm
// @desc    Confirm booking after payment
router.put('/:id/confirm', protect, async (req, res) => {
  try {
    const { paymentId, razorpayOrderId, paymentOrderId } = req.body;
    const booking = await Booking.findById(req.params.id);

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (booking.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Update booking status
    booking.paymentStatus = 'completed';
    if (paymentId) {
      booking.paymentId = paymentId;
    }
    const resolvedOrderId = paymentOrderId || razorpayOrderId;
    if (resolvedOrderId) {
      booking.razorpayOrderId = resolvedOrderId;
    }

    // Update show seats
    const show = await Show.findById(booking.showId);
    if (show && show.seats) {
      booking.seats.forEach(seat => {
        const seatIndex = show.seats.findIndex(
          s => s.row === seat.row && s.number === seat.number
        );
        if (seatIndex > -1) {
          show.seats[seatIndex].status = 'booked';
        }
      });
      await show.save();
    }
    await booking.save();

    // Update user bookings
    const User = require('../models/User');
    await User.findByIdAndUpdate(req.user._id, {
      $push: { bookings: booking._id }
    });

    res.json({
      success: true,
      booking
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;

