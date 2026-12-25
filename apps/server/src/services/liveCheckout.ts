import { env } from '../config/env';
import { paymentService } from './paymentService';
import { Restaurant } from '../models/Restaurant';
import { Payment } from '../models/Payment';
import { Order } from '../models/Order';

// Explicit approval for Kumar milk. Never grant permission by display name.
export const merchantId = '6acb6f1e713efd82a64041a0';
export function liveCheckoutEnabled() {
  return env.NODE_ENV === 'production' && process.env.ENABLE_LIVE_CHECKOUT === 'true'
    && paymentService.mode() === 'live';
}

export async function acceptingOrders() {
  if (!liveCheckoutEnabled()) return false;
  return !!(await Restaurant.exists({
    _id: merchantId, isActive: true, isDeleted: { $ne: true }, approvalStatus: 'approved',
    isOpen: true, payoutEnabled: true,
  }));
}

export function matchesCapture(payment: any, orderId: string, paymentId: string, paise: number) {
  return !!payment && payment.status === 'captured' && payment.id === paymentId &&
    payment.order_id === orderId && payment.currency === 'INR' &&
    Number.isSafeInteger(paise) && paise > 0 && payment.amount === paise;
}

// Financial reporting requires an explicit paid, live ledger match.
// An order status alone cannot identify gateway mode, including on legacy records.
export const liveLedger = {
  $lookup: {
    from: Payment.collection.name, localField: 'razorpayOrderId', foreignField: 'razorpayOrderId',
    let: { oid: '$_id', pid: '$paymentId' },
    pipeline: [
      { $match: { mode: 'live', status: 'PAID', razorpayPaymentId: { $type: 'string' },
        $expr: { $and: [
          { $eq: ['$razorpayPaymentId', '$$pid'] },
          { $or: [{ $eq: ['$orderId', '$$oid'] }, { $in: ['$$oid', { $ifNull: ['$orderIds', []] }] }] },
        ] } } },
      { $project: { _id: 1 } },
    ],
    as: 'livePayment',
  },
};
export const livePaid = [liveLedger, { $match: { 'livePayment.0': { $exists: true } } }];
export async function liveOrderIds(restaurantId: any) {
  const rows = await Order.aggregate([
    { $match: { restaurantId, paymentStatus: 'PAID', isDeleted: { $ne: true } } },
    ...livePaid, { $project: { _id: 1 } },
  ]);
  return rows.map(row => row._id);
}
