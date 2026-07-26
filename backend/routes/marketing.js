const express = require('express');
const router = express.Router();
const { getMarketingStats, sendCampaign, getCampaigns } = require('../controllers/marketingController');
const { protect, tenantCheck, authorize } = require('../middleware/auth');

router.get('/stats/:restaurantId', protect, authorize('owner', 'manager'), tenantCheck(), getMarketingStats);
router.get('/campaigns/:restaurantId', protect, authorize('owner', 'manager'), tenantCheck(), getCampaigns);
router.post('/campaign', protect, authorize('owner', 'manager'), tenantCheck(), sendCampaign);

module.exports = router;
