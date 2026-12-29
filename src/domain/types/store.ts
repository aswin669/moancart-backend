/** Filled in by the owner; the contact and policy pages are written with it. */
export interface StoreSettingsEntity {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  supportHours: string | null;
  grievanceOfficer: string | null;
  /** In words, such as "5 to 8 days". */
  deliveryTime: string | null;
  /** Days after delivery in which a return can be asked for. */
  returnDays: number;
  /** Days within which a refund is paid once the item is back. */
  refundDays: number;
}

export interface PublicStoreEntity extends StoreSettingsEntity {
  shippingFee: number;
  /** Orders from this amount are delivered free. */
  freeShippingMin: number;
}
