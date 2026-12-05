import { z } from "zod";
import { RequestType, Priority } from "~/server/db";

/**
 * Shared Zod schema for creating a Request via tRPC input.
 * All fields must be serialisable (e.g. dates as ISO strings).
 */
export const createRequestInput = z.object({
  employeeName: z.string().min(1, "Le nom est requis"),
  employeeDepartment: z.string().min(1, "Le département est requis"),
  employeeSite: z.string().min(1, "Le site est requis"),
  type: z.nativeEnum(RequestType),
  priority: z.nativeEnum(Priority).default(Priority.STANDARD),
  dueDate: z.string().datetime().optional().nullable(),
  assignedTechnicianId: z.string().cuid().optional().nullable(),
  departmentId: z.string().cuid().optional().nullable(),
  formId: z.string().cuid().optional().nullable(),
});

export const requestIdInput = z.string().cuid("ID de demande invalide");

export type CreateRequestInput = z.infer<typeof createRequestInput>;
