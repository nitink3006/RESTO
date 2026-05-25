const Plan = require('../models/Plan');

// @desc    Get all active subscription plans
// @route   GET /api/plans
// @access  Public (or Superadmin/Owner)
exports.getPlans = async (req, res) => {
  try {
    const plans = await Plan.find().sort('displayOrder');
    res.json({ success: true, data: plans });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create a new subscription plan
// @route   POST /api/plans
// @access  Superadmin
exports.createPlan = async (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    const { planId, label, price, features, color, isActive, displayOrder } = req.body;
    
    const existing = await Plan.findOne({ planId });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Plan ID already exists' });
    }

    const plan = await Plan.create({
      planId, label, price, features, color, isActive, displayOrder
    });
    
    res.status(201).json({ success: true, data: plan });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update a subscription plan
// @route   PUT /api/plans/:id
// @access  Superadmin
exports.updatePlan = async (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });

    Object.assign(plan, req.body);
    await plan.save();

    res.json({ success: true, data: plan });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete a subscription plan
// @route   DELETE /api/plans/:id
// @access  Superadmin
exports.deletePlan = async (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });

    await plan.deleteOne();

    res.json({ success: true, message: 'Plan removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
