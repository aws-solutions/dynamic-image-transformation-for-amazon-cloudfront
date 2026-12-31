// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: Apache-2.0

import { z } from "zod";

// Strict validation schemas for user inputs
const mappingIdSchema = z.uuid({ version: "v4" });
const mappingNameSchema = z
  .string()
  .min(1)
  .max(100)
  .trim()
  .regex(/^[a-zA-Z0-9 _-]+$/, "Only alphanumeric, spaces, underscore, hyphen allowed");
const descriptionSchema = z.string().max(500).trim();
const hostHeaderPatternSchema = z
  .string()
  .min(1)
  .max(253)
  .regex(
    /^(?:\*\.)?[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/,
    "Invalid host pattern - use format: example.com or *.example.com"
  );
const pathPatternSchema = z
  .string()
  .min(1)
  .max(1023)
  .regex(/^\/(?:[a-zA-Z0-9._-]+\/?)*(?:\*)?$/, "Invalid path pattern - use format: /path or /path/* for wildcards");
const originIdSchema = z.uuid({ version: "v4" });
const policyIdSchema = z.uuid({ version: "v4" });
// When true, the literal part of the matched path pattern is removed from the request path
// before it is sent to the origin (/api/* + /api/a.png -> origin receives /a.png).
const stripPathPatternSchema = z.boolean();

const stripRequiresPathPattern = {
  check: (data: { stripPathPattern?: boolean | null; pathPattern?: string | null }) =>
    data.stripPathPattern !== true || !!data.pathPattern,
  params: {
    message: "stripPathPattern can only be enabled for path pattern mappings",
    path: ["stripPathPattern"],
  },
};

/**
 * Zod schema for Mapping entity
 * Based on OpenAPI spec components/schemas/Mapping
 */
const MappingSchema = z
  .strictObject({
    mappingId: mappingIdSchema,
    mappingName: mappingNameSchema,
    description: descriptionSchema.optional(),
    hostHeaderPattern: hostHeaderPatternSchema.optional(),
    pathPattern: pathPatternSchema.optional(),
    stripPathPattern: stripPathPatternSchema.optional(),
    originId: originIdSchema,
    policyId: policyIdSchema.optional(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime().optional(),
  })
  .refine((data) => data.hostHeaderPattern || data.pathPattern, {
    message: "Mapping must have at least one of hostHeaderPattern or pathPattern",
    path: ["hostHeaderPattern", "pathPattern"],
  })
  .refine((data) => !(data.hostHeaderPattern && data.pathPattern), {
    message: "Mapping cannot have both hostHeaderPattern and pathPattern",
    path: ["hostHeaderPattern", "pathPattern"],
  })
  .refine(stripRequiresPathPattern.check, stripRequiresPathPattern.params);

/**
 * Zod schema for mapping create request
 * Based on OpenAPI spec components/schemas/MappingCreate
 */
const MappingCreateSchema = z
  .strictObject({
    mappingName: mappingNameSchema,
    description: descriptionSchema.optional(),
    hostHeaderPattern: hostHeaderPatternSchema.optional(),
    pathPattern: pathPatternSchema.optional(),
    stripPathPattern: stripPathPatternSchema.optional(),
    originId: originIdSchema,
    policyId: policyIdSchema.optional(),
  })
  .refine((data) => data.hostHeaderPattern || data.pathPattern, {
    message: "Mapping must have at least one of hostHeaderPattern or pathPattern",
    path: ["hostHeaderPattern", "pathPattern"],
  })
  .refine((data) => !(data.hostHeaderPattern && data.pathPattern), {
    message: "Mapping cannot have both hostHeaderPattern and pathPattern",
    path: ["hostHeaderPattern", "pathPattern"],
  })
  .refine(stripRequiresPathPattern.check, stripRequiresPathPattern.params);

/**
 * Zod schema for mapping update request
 * Based on OpenAPI spec components/schemas/MappingUpdate
 */
const MappingUpdateSchema = z
  .strictObject({
    mappingName: mappingNameSchema.optional(),
    description: descriptionSchema.nullable().optional(),
    hostHeaderPattern: hostHeaderPatternSchema.nullable().optional(),
    pathPattern: pathPatternSchema.nullable().optional(),
    stripPathPattern: stripPathPatternSchema.nullable().optional(),
    originId: originIdSchema.optional(),
    policyId: policyIdSchema.nullable().optional(),
  })
  .refine(
    (data) => {
      const hasName = data.mappingName !== undefined;
      const hasDescription = data.description !== undefined;
      const hasHost = data.hostHeaderPattern !== undefined;
      const hasPath = data.pathPattern !== undefined;
      const hasOrigin = data.originId !== undefined;
      const hasPolicy = data.policyId !== undefined;
      const hasStrip = data.stripPathPattern !== undefined;

      // Must have at least one field to update
      const hasAnyField = hasName || hasDescription || hasHost || hasPath || hasOrigin || hasPolicy || hasStrip;
      if (!hasAnyField) return false;

      // Cannot set both patterns simultaneously (null counts as "touching" the field but not "setting" it)
      const settingHost = data.hostHeaderPattern !== undefined && data.hostHeaderPattern !== null;
      const settingPath = data.pathPattern !== undefined && data.pathPattern !== null;
      if (settingHost && settingPath) return false;

      // Cannot remove both patterns simultaneously
      const removingHost = data.hostHeaderPattern === null;
      const removingPath = data.pathPattern === null;
      if (removingHost && removingPath) return false;

      return true;
    },
    {
      message: "At least one field must be provided for update, cannot set both patterns, and cannot remove both patterns simultaneously",
      path: ["hostHeaderPattern", "pathPattern"],
    }
  )
  // The merged entity is validated again by MappingSchema; this rejects the obvious conflict early.
  .refine((data) => !(data.stripPathPattern === true && data.hostHeaderPattern), stripRequiresPathPattern.params);

// Type exports for use with mapping requests for static type checking
export type Mapping = z.infer<typeof MappingSchema>;
export type MappingCreate = z.infer<typeof MappingCreateSchema>;
export type MappingUpdate = z.infer<typeof MappingUpdateSchema>;

// Runtime validators for mapping and create/update requests
export const validateMapping = (item: any) => MappingSchema.safeParse(item);
export const validateMappingCreate = (item: any) => MappingCreateSchema.safeParse(item);
export const validateMappingUpdate = (item: any) => MappingUpdateSchema.safeParse(item);
