import type { DesignRules } from '@/core/model/product';
import { describeAcceptedTypes } from '@/features/uploads/processImageUpload';

const BYTES_PER_MB = 1024 * 1024;

/** Customer-facing summary of the upload rules: "PNG, JPG, WebP, SVG · up to 15 MB". */
export function describeUploadLimits(rules: DesignRules['upload']): string {
  return `${describeAcceptedTypes(rules)} · up to ${Math.round(rules.maxBytes / BYTES_PER_MB)} MB`;
}
