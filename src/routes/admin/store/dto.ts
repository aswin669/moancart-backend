import { z } from 'zod';

import { optionalText, phoneSchema } from '../../../utils/validation';

const days = (message: string) => z.number({ message }).int(message).min(1, message).max(60, message);

export const storeSettingsBodySchema = z.object({
  businessName: z.string().trim().min(1, 'Enter the name of the business').max(150),
  address: z.string().trim().min(1, 'Enter the address of the business').max(400),
  phone: phoneSchema,
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
  supportHours: optionalText(100),
  grievanceOfficer: optionalText(120),
  deliveryTime: optionalText(60),
  returnDays: days('Returns can be allowed for 1 to 60 days'),
  refundDays: days('Refunds can take 1 to 60 days'),
});
