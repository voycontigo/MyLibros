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

async function searchGoogle(query: string): Promise<GoogleBook[]> {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=20&langRestrict=es`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("google");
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

async function searchOpenLibrary(query: string): Promise<GoogleBook[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=20&fields=key,title,author_name,cover_i,number_of_pages_median,language`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("openlibrary");
  const data = await res.json();
  const docs = data.docs ?? [];
  // Priorizamos las ediciones en español para que el título salga en español.
  const isSpanish = (d: any) =>
    Array.isArray(d.language)
      ? d.language.includes("spa")
      : d.language === "spa";
  return [...docs]
    .sort((a: any, b: any) => Number(isSpanish(b)) - Number(isSpanish(a)))
    .map((d: any) => ({
      id: `ol:${d.key}`,
      title: d.title ?? "Sin título",
      authors: d.author_name ?? [],
      thumbnail: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
      pageCount: d.number_of_pages_median ?? null,
    }));
}

export async function searchGoogleBooks(query: string): Promise<GoogleBook[]> {
  try {
    const r = await searchGoogle(query);
    if (r.length > 0) return r;
  } catch {
    // Google suele limitar peticiones anónimas; usamos Open Library
  }
  return searchOpenLibrary(query);
}
