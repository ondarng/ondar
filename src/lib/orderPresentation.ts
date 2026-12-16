export interface OrderPresentationInput {
  orderStatus: string;
  paymentStatus: string;
  holdExpiresAt?: Date | string | null;
  now?: Date;
}

export interface OrderPresentationState {
  isCancelled: boolean;
  isExpired: boolean;
  isPaid: boolean;
  isPaymentSent: boolean;
  isAwaitingPayment: boolean;
  isPackaging: boolean;
  isReadyPickup: boolean;
  isOutForDelivery: boolean;
  isCompleted: boolean;
  showBankDetails: boolean;
  canSubmitPaymentSent: boolean;
  heading: string;
  description: string;
}

export function getOrderPresentationState(
  input: OrderPresentationInput
): OrderPresentationState {
  const nowMs = (input.now ?? new Date()).getTime();
  const isCancelled = input.orderStatus === "CANCELLED";
  const isPaid = input.paymentStatus === "PAID";
  const holdMs = input.holdExpiresAt
    ? new Date(input.holdExpiresAt).getTime()
    : Number.NaN;
  const isExpired =
    !isCancelled &&
    !isPaid &&
    input.paymentStatus === "AWAITING_PAYMENT" &&
    input.orderStatus !== "PAYMENT_SENT" &&
    Number.isFinite(holdMs) &&
    holdMs <= nowMs;

  const isPaymentSent = !isCancelled && !isExpired && input.orderStatus === "PAYMENT_SENT";
  const isAwaitingPayment =
    !isCancelled &&
    !isExpired &&
    !isPaid &&
    !isPaymentSent &&
    input.paymentStatus === "AWAITING_PAYMENT";
  const isPackaging = !isCancelled && input.orderStatus === "TO_FULFIL";
  const isReadyPickup = !isCancelled && input.orderStatus === "READY_FOR_PICKUP";
  const isOutForDelivery = !isCancelled && input.orderStatus === "OUT_FOR_DELIVERY";
  const isCompleted = !isCancelled && input.orderStatus === "COMPLETED";

  const showBankDetails = !isCancelled && !isExpired && !isPaid && (isAwaitingPayment || isPaymentSent);
  const canSubmitPaymentSent = isAwaitingPayment;

  let heading = "Awaiting payment confirmation";
  let description =
    "Complete your payment or submit your transfer confirmation below to secure your items.";

  if (isCancelled || isExpired) {
    heading = "This order was cancelled";
    description = isExpired
      ? "The payment hold for this order expired, so the items were released back to the store."
      : "This order has been cancelled. No payment is needed.";
  } else if (isCompleted) {
    heading = "Order fulfilled successfully";
    description =
      "This order has been completed and received. Thank you for shopping with us!";
  } else if (isOutForDelivery) {
    heading = "Your order is on the way!";
    description =
      "The vendor has handed your order to the dispatch rider. Ensure your phone is reachable.";
  } else if (isReadyPickup) {
    heading = "Your order is ready for pickup";
    description =
      "Your items have been safely prepared. See the pickup instructions below.";
  } else if (isPackaging) {
    heading = "Payment confirmed! Packing items";
    description =
      "The vendor has confirmed your payment and is currently preparing your order.";
  } else if (isPaymentSent) {
    heading = "Payment claim under review";
    description =
      "Your payment claim was recorded. The seller is verifying their bank account and will advance the tracking immediately.";
  }

  return {
    isCancelled,
    isExpired,
    isPaid,
    isPaymentSent,
    isAwaitingPayment,
    isPackaging,
    isReadyPickup,
    isOutForDelivery,
    isCompleted,
    showBankDetails,
    canSubmitPaymentSent,
    heading,
    description,
  };
}
