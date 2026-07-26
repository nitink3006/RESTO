const CONSTANTS = {
  // Role Hierarchy for Privilege Management
  ROLE_HIERARCHY: {
    'superadmin': 100,
    'owner': 80,
    'manager': 50,
    'staff': 20,
    'waiter': 10,
    'kitchen': 10
  },

  // Loyalty Program Defaults
  LOYALTY: {
    DEFAULT_REWARD_PERCENT: process.env.DEFAULT_LOYALTY_REWARD_PERCENT ? parseInt(process.env.DEFAULT_LOYALTY_REWARD_PERCENT) : 10,
    TIERS: {
      BRONZE_MAX: process.env.LOYALTY_BRONZE_MAX ? parseInt(process.env.LOYALTY_BRONZE_MAX) : 3000,
      SILVER_MAX: process.env.LOYALTY_SILVER_MAX ? parseInt(process.env.LOYALTY_SILVER_MAX) : 8000,
      GOLD_MAX: process.env.LOYALTY_GOLD_MAX ? parseInt(process.env.LOYALTY_GOLD_MAX) : 15000,
    },
    RFM: {
      CHAMPION_ORDERS: 10,
      CHAMPION_SPENT: 10000,
      LOYAL_ORDERS: 4,
      AT_RISK_DAYS: 30,
      LOST_DAYS: 60
    }
  },

  // Pagination & API Limits
  API: {
    MAX_ORDERS_LIMIT: 100,
    DEFAULT_ORDERS_LIMIT: 50,
    ANALYTICS_CACHE_TTL_MS: 5 * 60 * 1000
  }
};

module.exports = CONSTANTS;
