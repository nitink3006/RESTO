const MarketingService = require('../services/MarketingService');

exports.getMarketingStats = async (req, res, next) => {
  try {
    const stats = await MarketingService.getMarketingStats(req.params.restaurantId);
    res.json({ success: true, data: stats });
  } catch (error) {
    next(error);
  }
};

exports.sendCampaign = async (req, res, next) => {
  try {
    const { restaurantId, targetSegment, message, offerCode } = req.body;
    const result = await MarketingService.enqueueCampaign(restaurantId, targetSegment, message, offerCode);
    res.status(202).json({ 
      success: true, 
      message: `Campaign successfully queued for background processing!`,
      jobId: result.jobId
    });
  } catch (error) {
    next(error);
  }
};

exports.getCampaigns = async (req, res, next) => {
  try {
    const campaigns = await MarketingService.getCampaigns(req.params.restaurantId);
    res.json({ success: true, data: campaigns });
  } catch (error) {
    next(error);
  }
};
