const express = require('express');
const axios = require('axios');
const { protect } = require('../middleware/auth');
const Booking = require('../models/Booking');

const router = express.Router();

const PAYMENT_API_URL = process.env.PAYMENT_API_URL || 'http://localhost:3100';
const PAYMENT_API_VERSION = process.env.PAYMENT_API_VERSION || 'v68';
const MERCHANT_ACCOUNT = process.env.PAYMENT_MERCHANT || 'QuickShowMockAccount';

// @route   POST /api/payments/create-order
// @desc    Create payment session with mock Adyen API
router.post('/create-order', protect, async (req, res) => {
  try {
    const { bookingId, paymentMethodType = 'scheme' } = req.body;

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (booking.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const payload = {
      amount: {
        currency: 'INR',
        value: booking.amountPaid
      },
      reference: booking.ticketNumber,
      merchantAccount: MERCHANT_ACCOUNT,
      paymentMethod: {
        type: paymentMethodType
      },
      shopperEmail: req.user.email,
      storePaymentMethod: false,
      returnUrl: process.env.PAYMENT_RETURN_URL || 'http://localhost:3000/payment/success',
      additionalData: {
        bookingId: booking._id.toString(),
        userId: req.user._id.toString()
      }
    };

    const paymentResponse = await axios.post(
      `${PAYMENT_API_URL.replace(/\/$/, '')}/${PAYMENT_API_VERSION}/payments`,
      payload,
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );

    const paymentResult = paymentResponse.data || {};
    const normalizedResultCode = (paymentResult.resultCode || 'Authorised').toLowerCase();
    const failureStatuses = ['refused', 'cancelled', 'failed'];
    const isApproved = !failureStatuses.includes(normalizedResultCode);

    booking.paymentId = paymentResult.pspReference || booking.paymentId || `mock_payment_${Date.now()}`;
    booking.razorpayOrderId =
      paymentResult.merchantReference ||
      paymentResult?.order?.pspReference ||
      booking.razorpayOrderId ||
      `mock_order_${Date.now()}`;
    booking.paymentStatus = 'pending';
    await booking.save();

    res.json({
      success: isApproved,
      paymentResult,
      bookingId: booking._id
    });
  } catch (error) {
    console.error('Payment initiation failed:', error.response?.data || error.message);
    res.status(500).json({
      message: 'Payment initiation failed',
      error: error.response?.data || error.message
    });
  }
});

module.exports = router;

