const Customer = require('../models/Customer');

exports.getCustomerByPhone = async (req, res) => {
  try {
    const { restaurantId, phone } = req.params;
    const customer = await Customer.findOne({ restaurantId, phone });
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found' });
    }
    res.json({ success: true, data: customer });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
