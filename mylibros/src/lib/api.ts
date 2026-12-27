import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { BookStatus, TrackedBook } from "./books";

export interface AuthUser {
  id: number;
  username: string;
}

interface BookRow {
  id: string;
  title: string;
  authors: string[] | null;
  thumbnail: string | null;
  page_count: number | null;
  total_chapters: number | null;
  chapters_read: number;
  status: string;
  added_at: string | number;
  finished_at: string | number | null;
}

function rowToBook(r: BookRow): TrackedBook {
  return {
    id: r.id,
    title: r.title,
    authors: Array.isArray(r.authors) ? r.authors : [],
    thumbnail: r.thumbnail,
    pageCount: r.page_count,
    totalChapters: r.total_chapters,
    chaptersRead: r.chapters_read,
    status: r.status as BookStatus,
    addedAt: Number(r.added_at),
    finishedAt: r.finished_at == null ? null : Number(r.finished_at),
  };
}

// ---- Auth ---------------------------------------------------------------

async function currentUserId(): Promise<number | null> {
  const { getAppSession } = await import("./auth");
  const session = await getAppSession();
  return session.data.userId ?? null;
}

async function requireUserId(): Promise<number> {
  const id = await currentUserId();
  if (id == null) throw new Error("No autenticado");
  return id;
}

const credentials = z.object({
  username: z.string().trim().min(1, "Introduce un usuario").max(60),
  password: z.string().min(6, "La contraseña debe tener al menos 6 caracteres").max(200),
});

export const fetchMe = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthUser | null> => {
    const { query } = await import("./db");
    const id = await currentUserId();
    if (id == null) return null;
    const res = await query<{ id: number; username: string }>(
      "SELECT id, username FROM users WHERE id = $1",
      [id],
    );
    const row = res.rows[0];
    return row ? { id: Number(row.id), username: row.username } : null;
  },
);

export const registerUser = createServerFn({ method: "POST" })
  .validator(credentials)
  .handler(async ({ data }): Promise<AuthUser> => {
    const { query } = await import("./db");
    const { hashPassword, getAppSession } = await import("./auth");
    const username = data.username.trim();

    const exists = await query("SELECT 1 FROM users WHERE lower(username) = lower($1)", [
      username,
    ]);
    if (exists.rows.length > 0) {
      throw new Error("Ese usuario ya existe. Inicia sesión.");
    }

    const res = await query<{ id: number; username: string }>(
      "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username",
      [username, hashPassword(data.password)],
    );
    const user = res.rows[0]!;
    const session = await getAppSession();
    await session.update({ userId: Number(user.id) });
    return { id: Number(user.id), username: user.username };
  });

export const loginUser = createServerFn({ method: "POST" })
  .validator(credentials)
  .handler(async ({ data }): Promise<AuthUser> => {
    const { query } = await import("./db");
    const { verifyPassword, getAppSession } = await import("./auth");

    const res = await query<{ id: number; username: string; password_hash: string }>(
      "SELECT id, username, password_hash FROM users WHERE lower(username) = lower($1)",
      [data.username.trim()],
    );
    const row = res.rows[0];
    if (!row || !verifyPassword(data.password, row.password_hash)) {
      throw new Error("Usuario o contraseña incorrectos");
    }
    const session = await getAppSession();
    await session.update({ userId: Number(row.id) });
    return { id: Number(row.id), username: row.username };
  });

export const logoutUser = createServerFn({ method: "POST" }).handler(async () => {
  const { getAppSession } = await import("./auth");
  const session = await getAppSession();
  await session.clear();
  return { ok: true };
});

/** True when no account exists yet (first run → show "create account"). */
export const hasAnyUser = createServerFn({ method: "GET" }).handler(async (): Promise<boolean> => {
  const { query } = await import("./db");
  const res = await query("SELECT 1 FROM users LIMIT 1");
  return res.rows.length > 0;
});

// ---- Books --------------------------------------------------------------

export const fetchBooks = createServerFn({ method: "GET" }).handler(
  async (): Promise<TrackedBook[]> => {
    const { query } = await import("./db");
    const userId = await requireUserId();
    const res = await query<BookRow>(
      `SELECT id, title, authors, thumbnail, page_count, total_chapters,
              chapters_read, status, added_at, finished_at
         FROM books WHERE user_id = $1
        ORDER BY added_at DESC`,
      [userId],
    );
    return res.rows.map(rowToBook);
  },
);

const newBook = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  authors: z.array(z.string()).default([]),
  thumbnail: z.string().nullable().default(null),
  pageCount: z.number().int().nullable().default(null),
  status: z.enum(["reading", "pending", "finished"]),
});

export const addBook = createServerFn({ method: "POST" })
  .validator(newBook)
  .handler(async ({ data }): Promise<TrackedBook[]> => {
    const { query } = await import("./db");
    const userId = await requireUserId();
    const now = Date.now();
    await query(
      `INSERT INTO books (user_id, id, title, authors, thumbnail, page_count,
                          total_chapters, chapters_read, status, added_at, finished_at)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6,NULL,0,$7,$8,$9)
       ON CONFLICT (user_id, id) DO NOTHING`,
      [
        userId,
        data.id,
        data.title,
        JSON.stringify(data.authors),
        data.thumbnail,
        data.pageCount,
        data.status,
        now,
        data.status === "finished" ? now : null,
      ],
    );
    const res = await query<BookRow>(
      `SELECT id, title, authors, thumbnail, page_count, total_chapters,
              chapters_read, status, added_at, finished_at
         FROM books WHERE user_id = $1 ORDER BY added_at DESC`,
      [userId],
    );
    return res.rows.map(rowToBook);
  });

const bookPatch = z.object({
  id: z.string().min(1),
  patch: z.object({
    status: z.enum(["reading", "pending", "finished"]).optional(),
    chaptersRead: z.number().int().min(0).optional(),
    totalChapters: z.number().int().min(1).nullable().optional(),
    finishedAt: z.number().nullable().optional(),
  }),
});

export const updateBook = createServerFn({ method: "POST" })
  .validator(bookPatch)
  .handler(async ({ data }): Promise<TrackedBook[]> => {
    const { query } = await import("./db");
    const userId = await requireUserId();
    const { patch } = data;

    const sets: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    const push = (col: string, val: unknown) => {
      sets.push(`${col} = $${i++}`);
      params.push(val);
    };
    if (patch.status !== undefined) push("status", patch.status);
    if (patch.chaptersRead !== undefined) push("chapters_read", patch.chaptersRead);
    if (patch.totalChapters !== undefined) push("total_chapters", patch.totalChapters);
    if (patch.finishedAt !== undefined) push("finished_at", patch.finishedAt);

    if (sets.length > 0) {
      params.push(userId, data.id);
      await query(
        `UPDATE books SET ${sets.join(", ")} WHERE user_id = $${i++} AND id = $${i}`,
        params,
      );
    }
    const res = await query<BookRow>(
      `SELECT id, title, authors, thumbnail, page_count, total_chapters,
              chapters_read, status, added_at, finished_at
         FROM books WHERE user_id = $1 ORDER BY added_at DESC`,
      [userId],
    );
    return res.rows.map(rowToBook);
  });

export const removeBook = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().min(1) }))
  .handler(async ({ data }): Promise<TrackedBook[]> => {
    const { query } = await import("./db");
    const userId = await requireUserId();
    await query("DELETE FROM books WHERE user_id = $1 AND id = $2", [userId, data.id]);
    const res = await query<BookRow>(
      `SELECT id, title, authors, thumbnail, page_count, total_chapters,
              chapters_read, status, added_at, finished_at
         FROM books WHERE user_id = $1 ORDER BY added_at DESC`,
      [userId],
    );
    return res.rows.map(rowToBook);
  });

export const resetStats = createServerFn({ method: "POST" }).handler(
  async (): Promise<TrackedBook[]> => {
    const { query } = await import("./db");
    const userId = await requireUserId();
    await query("UPDATE books SET finished_at = NULL WHERE user_id = $1", [userId]);
    const res = await query<BookRow>(
      `SELECT id, title, authors, thumbnail, page_count, total_chapters,
              chapters_read, status, added_at, finished_at
         FROM books WHERE user_id = $1 ORDER BY added_at DESC`,
      [userId],
    );
    return res.rows.map(rowToBook);
  },
);
