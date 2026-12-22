import { z } from "zod";

export const createBookmarkSchema = z.object({
  // Optional: when left out, the page's own title (or its host) is used.
  title: z.string().trim().max(255).optional(),
  url: z.string().url("Must be a valid URL").max(2000).refine((u) => /^https?:\/\//i.test(u), "Use an http(s) link"),
  // Optional: worked out from the link when left out.
  category: z.string().max(50).optional(),
  description: z.string().optional(),
  tags: z.array(z.string()).default([]),
  isPinned: z.boolean().default(false),
  isCompleted: z.boolean().default(false),
});

export const updateBookmarkSchema = createBookmarkSchema.partial().extend({
  title: z.string().trim().min(1).max(255).optional(),
});

export type CreateBookmarkInput = z.infer<typeof createBookmarkSchema>;
export type UpdateBookmarkInput = z.infer<typeof updateBookmarkSchema>;
