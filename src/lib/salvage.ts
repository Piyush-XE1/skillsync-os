import { z } from "zod";

type Salvaged = { ok: true; value: unknown } | { ok: false };

/**
 * Keep everything in `value` that `schema` accepts and drop only what it does
 * not, at the smallest possible level: a bad optional field falls back to its
 * default, a bad list entry is removed, and its neighbours are untouched.
 *
 * The path of everything given up is appended to `lost`, so callers can keep
 * the original and tell the user instead of discarding data silently.
 */
export function salvage(
  schema: z.ZodTypeAny,
  value: unknown,
  path: string,
  lost: string[],
): Salvaged {
  const parsed = schema.safeParse(value);
  if (parsed.success) return { ok: true, value: parsed.data };

  if (schema instanceof z.ZodDefault) {
    const inner = salvage(schema.unwrap() as z.ZodTypeAny, value, path, lost);
    if (inner.ok) return inner;
    lost.push(path);
    return { ok: true, value: schema.parse(undefined) };
  }

  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable) {
    const inner = salvage(schema.unwrap() as z.ZodTypeAny, value, path, lost);
    if (inner.ok) return inner;
    lost.push(path);
    return { ok: true, value: schema instanceof z.ZodNullable ? null : undefined };
  }

  if (schema instanceof z.ZodArray) {
    if (!Array.isArray(value)) return { ok: false };
    const kept: unknown[] = [];
    value.forEach((entry: unknown, index) => {
      const at = `${path}[${index}]`;
      const result = salvage(schema.element as z.ZodTypeAny, entry, at, lost);
      if (result.ok) kept.push(result.value);
      else lost.push(at);
    });
    return { ok: true, value: kept };
  }

  if (schema instanceof z.ZodObject) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false };
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    // Collected separately: if the whole record goes, it counts as one loss.
    const inside: string[] = [];
    for (const [key, field] of Object.entries(schema.shape)) {
      const result = salvage(field as z.ZodTypeAny, source[key], `${path}.${key}`, inside);
      if (!result.ok) return { ok: false };
      if (result.value !== undefined) out[key] = result.value;
    }
    lost.push(...inside);
    return { ok: true, value: out };
  }

  return { ok: false };
}
