import { z } from 'zod';

export const personStatusSchema = z.enum(['active', 'inactive', 'terminated', 'pending']);
export type PersonStatus = z.infer<typeof personStatusSchema>;

export const personSchema = z.object({
  id: z.string().uuid(),
  centralAccount: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string().email().nullable(),
  entryDate: z.string().date().nullable(),
  exitDate: z.string().date().nullable(),
  managerId: z.string().uuid().nullable(),
  primaryOrgUnitId: z.string().uuid().nullable(),
  status: personStatusSchema,
});
export type Person = z.infer<typeof personSchema>;

export const createPersonSchema = personSchema.omit({ id: true }).extend({
  status: personStatusSchema.default('active'),
});
export type CreatePersonInput = z.infer<typeof createPersonSchema>;

export const updatePersonSchema = createPersonSchema.partial();
export type UpdatePersonInput = z.infer<typeof updatePersonSchema>;
