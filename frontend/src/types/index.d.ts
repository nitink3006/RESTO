/**
 * RestoOS Central Type Definitions
 */

export interface MenuItem {
  _id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  isVeg: boolean;
  isAvailable: boolean;
  isBestseller?: boolean;
  isNew?: boolean;
  isMealOfDay?: boolean;
  salesCount?: number;
  preparationTime?: number;
}

export interface OrderItem {
  _id?: string;
  menuItemId: string | MenuItem;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'cancelled';
  isVeg?: boolean;
}

export interface Order {
  _id: string;
  orderNumber: string;
  restaurantId: string;
  tableId?: {
    _id: string;
    tableNumber: string;
  };
  customerInfo?: {
    name?: string;
    phone?: string;
  };
  items: OrderItem[];
  orderType: 'dine-in' | 'takeaway' | 'delivery' | 'aggregator';
  status: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'served' | 'completed' | 'cancelled';
  paymentStatus: 'unpaid' | 'paid' | 'partial' | 'refunded';
  paymentMethod?: string;
  subtotal: number;
  taxAmount: number;
  serviceCharge: number;
  discount: number;
  total: number;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  _id: string;
  name: string;
  phone: string;
  email?: string;
  restaurantId: string;
  loyaltyPoints: number;
  totalSpent: number;
  totalOrders: number;
  rfmSegment: string;
  loyaltyTier: string;
}
