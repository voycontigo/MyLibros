import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  BookOpen,
  BookMarked,
  CheckCircle2,
  Search,
  Plus,
  Minus,
  Trash2,
  Loader2,
  Library,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import {
  loadBooks,
  saveBooks,
  searchGoogleBooks,
  type TrackedBook,
  type BookStatus,
  type GoogleBook,
} from "@/lib/books";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MyLibros — Seguimiento de libros" },
      {
        name: "description",
        content:
          "Lleva el seguimiento de los libros que estás leyendo, los pendientes y los finalizados, con capítulos leídos.",
      },
      { property: "og:title", content: "MyLibros — Seguimiento de libros" },
      {
        property: "og:description",
        content:
          "Lleva el seguimiento de los libros que estás leyendo, los pendientes y los finalizados.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

const STATUS_LABEL: Record<BookStatus, string> = {
  reading: "Leyendo",
  pending: "Pendiente",
  finished: "Finalizado",
};

function Index() {
  const [books, setBooks] = useState<TrackedBook[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTab] = useState<BookStatus>("reading");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedBook, setSelectedBook] = useState<TrackedBook | null>(null);

  useEffect(() => {
    setBooks(loadBooks());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) saveBooks(books);
  }, [books, hydrated]);

  const addBook = (g: GoogleBook, status: BookStatus) => {
    setBooks((prev) => {
      if (prev.some((b) => b.id === g.id)) return prev;
      return [
        {
          id: g.id,
          title: g.title,
          authors: g.authors,
          thumbnail: g.thumbnail,
          pageCount: g.pageCount,
          totalChapters: null,
          chaptersRead: 0,
          status,
          addedAt: Date.now(),
          finishedAt: status === "finished" ? Date.now() : null,
        },
        ...prev,
      ];
    });
  };

  const updateBook = (id: string, patch: Partial<TrackedBook>) =>
    setBooks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const removeBook = (id: string) =>
    setBooks((prev) => prev.filter((b) => b.id !== id));

  const counts = useMemo(
    () => ({
      reading: books.filter((b) => b.status === "reading").length,
      pending: books.filter((b) => b.status === "pending").length,
      finished: books.filter((b) => b.status === "finished").length,
    }),
    [books],
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Library className="h-6 w-6 text-primary" />
            <h1 className="font-serif text-xl font-bold tracking-tight">
              MyLibros
            </h1>
          </div>
          <div className="flex items-center gap-1">
            <Link
              to="/estadisticas"
              aria-label="Estadísticas"
              className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <BarChart3 className="h-5 w-5" />
            </Link>
            <Button onClick={() => setSearchOpen(true)} size="sm">
              <Search className="mr-1 h-4 w-4" /> Añadir libro
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pb-24 pt-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as BookStatus)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="reading">
              <BookOpen className="mr-1 h-4 w-4" /> Leyendo ({counts.reading})
            </TabsTrigger>
            <TabsTrigger value="pending">
              <BookMarked className="mr-1 h-4 w-4" /> Pendiente ({counts.pending})
            </TabsTrigger>
            <TabsTrigger value="finished">
              <CheckCircle2 className="mr-1 h-4 w-4" /> Finalizado (
              {counts.finished})
            </TabsTrigger>
          </TabsList>

          {(["reading", "pending", "finished"] as BookStatus[]).map((s) => (
            <TabsContent key={s} value={s} className="mt-4 space-y-3">
              {books.filter((b) => b.status === s).length === 0 ? (
                <EmptyState status={s} onAdd={() => setSearchOpen(true)} />
              ) : s === "finished" || s === "pending" ? (
                <CoverGrid
                  books={books.filter((b) => b.status === s)}
                  onSelect={(b) => setSelectedBook(b)}
                />
              ) : (
                books
                  .filter((b) => b.status === s)
                  .map((b) => (
                    <BookCard
                      key={b.id}
                      book={b}
                      onUpdate={updateBook}
                      onRemove={removeBook}
                    />
                  ))
              )}
            </TabsContent>
          ))}
        </Tabs>
      </main>

      <SearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        existingIds={books.map((b) => b.id)}
        onAdd={addBook}
      />
      <BookActionsDialog
        book={selectedBook}
        onOpenChange={(v) => {
          if (!v) setSelectedBook(null);
        }}
        onUpdate={updateBook}
        onRemove={removeBook}
      />
    </div>
  );
}

function EmptyState({
  status,
  onAdd,
}: {
  status: BookStatus;
  onAdd: () => void;
}) {
  const text =
    status === "reading"
      ? "No estás leyendo nada ahora mismo."
      : status === "pending"
        ? "No tienes libros pendientes."
        : "Aún no has finalizado ningún libro.";
  return (
    <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button variant="outline" size="sm" className="mt-3" onClick={onAdd}>
        <Plus className="mr-1 h-4 w-4" /> Buscar un libro
      </Button>
    </div>
  );
}

function BookCard({
  book,
  onUpdate,
  onRemove,
}: {
  book: TrackedBook;
  onUpdate: (id: string, patch: Partial<TrackedBook>) => void;
  onRemove: (id: string) => void;
}) {
  const progress =
    book.totalChapters && book.totalChapters > 0
      ? Math.round((book.chaptersRead / book.totalChapters) * 100)
      : null;

  const setChapters = (n: number) => {
    const max = book.totalChapters ?? Infinity;
    const clamped = Math.max(0, Math.min(n, max));
    onUpdate(book.id, { chaptersRead: clamped });
  };

  return (
    <div className="flex gap-3 rounded-xl border border-border bg-card p-3 shadow-sm">
      {book.thumbnail ? (
        <img
          src={book.thumbnail}
          alt={`Portada de ${book.title}`}
          loading="lazy"
          className="h-28 w-20 shrink-0 rounded-md object-cover"
        />
      ) : (
        <div className="flex h-28 w-20 shrink-0 items-center justify-center rounded-md bg-muted">
          <BookOpen className="h-6 w-6 text-muted-foreground" />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-serif font-semibold leading-tight">
              {book.title}
            </h3>
            <p className="truncate text-xs text-muted-foreground">
              {book.authors.join(", ") || "Autor desconocido"}
            </p>
          </div>
          <button
            onClick={() => onRemove(book.id)}
            aria-label="Eliminar libro"
            className="text-muted-foreground transition-colors hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-auto space-y-2 pt-2">
          {/* Capítulos */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => setChapters(book.chaptersRead - 1)}
              aria-label="Capítulo menos"
            >
              <Minus className="h-3 w-3" />
            </Button>
            <span className="text-xs text-muted-foreground">
              Capítulo <strong className="text-foreground">{book.chaptersRead}</strong>
              {book.totalChapters ? ` de ${book.totalChapters}` : ""}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => setChapters(book.chaptersRead + 1)}
              aria-label="Capítulo más"
            >
              <Plus className="h-3 w-3" />
            </Button>
            {!book.totalChapters && (
              <button
                className="text-xs text-accent underline underline-offset-2"
                onClick={() => {
                  const v = window.prompt(
                    "¿Cuántos capítulos tiene el libro?",
                    "20",
                  );
                  const n = v ? parseInt(v, 10) : NaN;
                  if (!isNaN(n) && n > 0)
                    onUpdate(book.id, { totalChapters: n });
                }}
              >
                Nº de capítulos
              </button>
            )}
          </div>

          {progress !== null && (
            <div className="flex items-center gap-2">
              <Progress value={progress} className="h-1.5 flex-1" />
              <span className="text-xs text-muted-foreground">{progress}%</span>
            </div>
          )}

          {/* Estado */}
          <Select
            value={book.status}
            onValueChange={(v) =>
              onUpdate(book.id, {
                status: v as BookStatus,
                finishedAt: v === "finished" ? Date.now() : null,
              })
            }
          >
            <SelectTrigger className="h-8 w-full text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(STATUS_LABEL) as BookStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

function SearchDialog({
  open,
  onOpenChange,
  existingIds,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  existingIds: string[];
  onAdd: (book: GoogleBook, status: BookStatus) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GoogleBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      return;
    }
    setLoading(true);
    setError(null);
    const t = setTimeout(async () => {
      try {
        setResults(await searchGoogleBooks(q));
      } catch {
        setError("No se pudo buscar. Revisa tu conexión.");
      } finally {
        setLoading(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-serif">Buscar un libro</DialogTitle>
          <DialogDescription>
            Busca por título o autor y añádelo a tu lista.
          </DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          placeholder="Ej. Cien años de soledad…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {loading && (
          <div className="flex justify-center py-6">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="space-y-2">
          {results.map((r) => {
            const added = existingIds.includes(r.id);
            return (
              <div
                key={r.id}
                className="flex items-center gap-3 rounded-lg border border-border bg-card p-2"
              >
                {r.thumbnail ? (
                  <img
                    src={r.thumbnail}
                    alt=""
                    loading="lazy"
                    className="h-16 w-11 shrink-0 rounded object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-11 shrink-0 items-center justify-center rounded bg-muted">
                    <BookOpen className="h-4 w-4 text-muted-foreground" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {r.authors.join(", ") || "Autor desconocido"}
                  </p>
                </div>
                {added ? (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    Añadido
                  </span>
                ) : (
                  <div className="flex shrink-0 flex-col gap-1">
                    <Button
                      size="sm"
                      variant="default"
                      className="h-7 text-xs"
                      onClick={() => onAdd(r, "reading")}
                    >
                      Leyendo
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      onClick={() => onAdd(r, "pending")}
                    >
                      Pendiente
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CoverGrid({
  books,
  onSelect,
}: {
  books: TrackedBook[];
  onSelect: (book: TrackedBook) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4">
      {books.map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => onSelect(b)}
          className="group text-left"
        >
          {b.thumbnail ? (
            <img
              src={b.thumbnail}
              alt={`Portada de ${b.title}`}
              loading="lazy"
              className="aspect-[2/3] w-full rounded-lg object-cover shadow-md transition-transform duration-200 group-hover:-translate-y-0.5"
            />
          ) : (
            <div className="flex aspect-[2/3] w-full items-center justify-center rounded-lg bg-muted">
              <BookOpen className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
          <p className="mt-2 line-clamp-2 text-xs leading-snug text-muted-foreground transition-colors group-hover:text-foreground">
            {b.title}
          </p>
        </button>
      ))}
    </div>
  );
}

function BookActionsDialog({
  book,
  onOpenChange,
  onUpdate,
  onRemove,
}: {
  book: TrackedBook | null;
  onOpenChange: (open: boolean) => void;
  onUpdate: (id: string, patch: Partial<TrackedBook>) => void;
  onRemove: (id: string) => void;
}) {
  const isPending = book?.status === "pending";

  return (
    <Dialog open={!!book} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle className="font-serif text-base leading-snug">
            {book?.title}
          </DialogTitle>
          <DialogDescription>
            {isPending
              ? "¿Qué quieres hacer con este pendiente?"
              : "¿Qué quieres hacer con este libro?"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {isPending ? (
            <>
              <Button
                variant="outline"
                className="w-full justify-start text-xs"
                onClick={() => {
                  if (book) onUpdate(book.id, { status: "reading" });
                  onOpenChange(false);
                }}
              >
                <BookOpen className="mr-1 h-3.5 w-3.5" /> Empezar a leer
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start text-xs"
                onClick={() => {
                  if (book)
                    onUpdate(book.id, {
                      status: "finished",
                      finishedAt: Date.now(),
                    });
                  onOpenChange(false);
                }}
              >
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Marcar como finalizado
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                className="w-full justify-start text-xs"
                onClick={() => {
                  if (book) onUpdate(book.id, { status: "reading" });
                  onOpenChange(false);
                }}
              >
                <BookOpen className="mr-1 h-3.5 w-3.5" /> Volver a Leyendo
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start text-xs"
                onClick={() => {
                  if (book) onUpdate(book.id, { status: "pending" });
                  onOpenChange(false);
                }}
              >
                <BookMarked className="mr-1 h-3.5 w-3.5" /> Pasar a Pendiente
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            className="w-full justify-start text-xs text-destructive"
            onClick={() => {
              if (book) onRemove(book.id);
              onOpenChange(false);
            }}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Quitar de mi lista
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
