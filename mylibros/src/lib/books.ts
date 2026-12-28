export type BookStatus = "reading" | "pending" | "finished";

export interface TrackedBook {
  id: string; // "ol:/works/…" (Open Library)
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

export interface BookResult {
  id: string;
  title: string;
  authors: string[];
  thumbnail: string | null;
  pageCount: number | null;
}

const OPEN_LIBRARY_FIELDS = [
  "key",
  "title",
  "author_name",
  "cover_i",
  "number_of_pages_median",
  "editions",
  "editions.key",
  "editions.title",
  "editions.language",
  "editions.cover_i",
].join(",");

interface OpenLibraryWork {
  key: string;
  title?: string;
  author_name?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
  editions?: { docs?: { title?: string; language?: string[]; cover_i?: number }[] };
}

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** "El mesías de Dune / Dune Messiah" → "El mesías de Dune" */
function stripOriginalTitle(title: string, original: string): string {
  const slash = title.lastIndexOf("/");
  if (slash > 0 && normalize(title.slice(slash + 1)) === normalize(original)) {
    return title.slice(0, slash).trim();
  }
  return title.trim();
}

function toBookResult(work: OpenLibraryWork): BookResult {
  // `title` es el título original de la obra; la edición española trae el suyo.
  const edition = work.editions?.docs?.[0];
  const spanish = edition?.language?.includes("spa") ? edition : undefined;
  const original = work.title ?? "Sin título";
  const cover = spanish?.cover_i ?? work.cover_i;
  return {
    id: `ol:${work.key}`,
    title: spanish?.title ? stripOriginalTitle(spanish.title, original) : original,
    authors: work.author_name ?? [],
    thumbnail: cover ? `https://covers.openlibrary.org/b/id/${cover}-M.jpg` : null,
    pageCount: work.number_of_pages_median ?? null,
  };
}

async function searchOpenLibrary(query: string, limit: number): Promise<BookResult[]> {
  // `lang=es` hace que Open Library elija la edición en español de cada obra.
  const params = new URLSearchParams({
    q: query,
    lang: "es",
    limit: String(limit),
    fields: OPEN_LIBRARY_FIELDS,
  });
  const res = await fetch(`https://openlibrary.org/search.json?${params}`);
  if (!res.ok) throw new Error("openlibrary");
  const data = (await res.json()) as { docs?: OpenLibraryWork[] };
  return (data.docs ?? []).map(toBookResult);
}

/** Primero los libros con edición en español; después, el resto. */
export async function searchBooks(query: string): Promise<BookResult[]> {
  const [spanish, all] = await Promise.allSettled([
    searchOpenLibrary(`${query} language:spa`, 20),
    searchOpenLibrary(query, 20),
  ]);
  if (spanish.status === "rejected" && all.status === "rejected") throw spanish.reason;

  const seen = new Set<string>();
  return [spanish, all]
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((book) => {
      const sameBook = `${normalize(book.title)}|${normalize(book.authors[0] ?? "")}`;
      if (seen.has(book.id) || seen.has(sameBook)) return false;
      seen.add(book.id).add(sameBook);
      return true;
    });
}
