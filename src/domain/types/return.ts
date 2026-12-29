export type ReturnReason = 'DAMAGED' | 'WRONG_ITEM' | 'SIZE' | 'NOT_AS_DESCRIBED' | 'OTHER';

/** COMPLETED: the item is back and the money has been returned. */
export type ReturnStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'COMPLETED';

/** What the customer sees of a return, next to the item. */
export interface ItemReturnEntity {
  status: ReturnStatus;
  qty: number;
  reason: ReturnReason;
  /** The store's message to the customer. */
  reply: string | null;
  refundAmount: number | null;
  createdAt: Date;
}

export interface AdminReturnEntity extends ItemReturnEntity {
  id: string;
  details: string | null;
  /** Where the customer wants the money, such as a UPI ID. */
  refundTo: string | null;
  /** What the store got back of its own cost. */
  costRecovered: number | null;
  /** What the customer paid for these pieces, after the coupon. */
  paid: number;
  /** What these pieces cost the store, when known. */
  cost: number | null;
  nextStatuses: ReturnStatus[];
  item: {
    productId: string | null;
    name: string;
    image: string;
    size: string | null;
    supplierOrderNumber: string | null;
  };
  order: { id: string; orderNumber: string; total: number; deliveredAt: Date | null };
  customer: { id: string; name: string; email: string; phone: string };
}
