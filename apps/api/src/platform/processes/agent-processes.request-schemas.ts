import { BadRequestException } from "@nestjs/common";
import { procureFlowStages } from "@sap-agents/shared";
import { z } from "zod";

const safeId = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/);
const account = z.string().trim().min(1).max(160);

export const processIdSchema = safeId;
export const processStageSchema = z.enum(procureFlowStages);

export const createProcessRequestSchema = z.object({
  agentKey: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(4000),
  requester: z.object({ domainAccount: account.optional() }).optional(),
  domainAccount: account.optional(),
  initialStage: processStageSchema.optional()
}).strict();

export const updateStageInputRequestSchema = z.object({
  fields: z.record(z.unknown()).refine((value) => Object.keys(value).length <= 100, "Too many draft fields"),
  updatedBy: account.optional(),
  expectedVersion: z.number().int().nonnegative()
}).strict();

export const checkProcessRequestSchema = z.object({
  checkedBy: account.optional()
}).strict();

export const confirmProcessRequestSchema = z.object({
  stage: processStageSchema,
  confirmedBy: account.optional(),
  comment: z.string().trim().max(1000).optional(),
  previewVersion: z.number().int().nonnegative(),
  idempotencyKey: safeId.max(200)
}).strict();

export const conversationMessageRequestSchema = z.object({
  id: safeId,
  role: z.literal("user"),
  text: z.string().trim().min(1).max(8000),
  createdAt: z.string().datetime()
}).strict();

export function parseProcessRequest<Output>(schema: z.ZodType<Output>, input: unknown, label: string): Output {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new BadRequestException(`Invalid ${label}: ${parsed.error.issues[0]?.message ?? "request"}`);
  }
  return parsed.data;
}
