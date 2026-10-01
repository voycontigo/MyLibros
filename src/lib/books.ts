export type BookStatus = "reading" | "pending" | "finished";

export interface TrackedBook {
  id: string; // google volume id
  title: string;
  authors: string[];
  thumbnail: string | null;
  pageCount: number | null;
  totalChapters: number | null;
  chaptersRead: number;
  status: BookStatus;
  addedAt: number;
  finishedAt: number | null;
}

const KEY = "lectura-tracker-books-v1";

export function loadBooks(): TrackedBook[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBooks(books: TrackedBook[]) {
  localStorage.setItem(KEY, JSON.stringify(books));
}

export interface GoogleBook {
  id: string;
  title: string;
  authors: string[];
  thumbnail: string | null;
  pageCount: number | null;
}

export async function searchGoogleBooks(query: string): Promise<GoogleBook[]> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=20&langRestrict=es`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Error al buscar");
  const data = await res.json();
  const items = data.items ?? [];
  return items.map((item: any) => {
    const v = item.volumeInfo ?? {};
    const img = v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail ?? null;
    return {
      id: item.id as string,
      title: v.title ?? "Sin título",
      authors: v.authors ?? [],
      thumbnail: img ? img.replace("http://", "https://") : null,
      pageCount: v.pageCount ?? null,
    };
  });
}
