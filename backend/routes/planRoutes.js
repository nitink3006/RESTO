const express = require('express');
const router = express.Router();
const { getPlans, createPlan, updatePlan, deletePlan } = require('../controllers/planController');
const { protect, authorize } = require('../middleware/auth');

router.get('/', getPlans);
router.post('/', protect, authorize('superadmin'), createPlan);
router.put('/:id', protect, authorize('superadmin'), updatePlan);
router.delete('/:id', protect, authorize('superadmin'), deletePlan);

module.exports = router;
