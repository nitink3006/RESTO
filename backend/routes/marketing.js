const express = require('express');
const router = express.Router();
const { getMarketingStats, sendCampaign, getCampaigns } = require('../controllers/marketingController');
const { protect } = require('../middleware/auth');

router.get('/stats/:restaurantId', protect, getMarketingStats);
router.get('/campaigns/:restaurantId', protect, getCampaigns);
router.post('/campaign', protect, sendCampaign);

module.exports = router;
