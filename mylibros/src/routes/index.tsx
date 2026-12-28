import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  BookOpen,
  BookMarked,
  CheckCircle2,
  Plus,
  Minus,
  Trash2,
  Loader2,
  LogOut,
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
import { Progress } from "@/components/ui/progress";
import {
  searchBooks,
  type TrackedBook,
  type BookStatus,
  type BookResult,
} from "@/lib/books";
import {
  addBook as addBookFn,
  fetchBooks,
  logoutUser,
  removeBook as removeBookFn,
  updateBook as updateBookFn,
} from "@/lib/api";

export const Route = createFileRoute("/")({
  beforeLoad: ({ context }) => {
    if (!context.user) throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "My Libros — Seguimiento de libros" },
      {
        name: "description",
        content:
          "Lleva el seguimiento de los libros que estás leyendo, los pendientes y los finalizados, con capítulos leídos.",
      },
      { property: "og:title", content: "My Libros — Seguimiento de libros" },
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
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState<BookStatus>("reading");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const booksQuery = useQuery({
    queryKey: ["books"],
    queryFn: () => fetchBooks(),
  });
  const books = useMemo(() => booksQuery.data ?? [], [booksQuery.data]);

  const selectedBook = useMemo(
    () => books.find((b) => b.id === selectedId) ?? null,
    [books, selectedId],
  );

  const setBooks = (list: TrackedBook[]) => qc.setQueryData(["books"], list);

  const addMutation = useMutation({
    mutationFn: (v: { g: BookResult; status: BookStatus }) =>
      addBookFn({
        data: {
          id: v.g.id,
          title: v.g.title,
          authors: v.g.authors,
          thumbnail: v.g.thumbnail,
          pageCount: v.g.pageCount,
          status: v.status,
        },
      }),
    onSuccess: setBooks,
  });

  const updateMutation = useMutation({
    mutationFn: (v: { id: string; patch: Partial<TrackedBook> }) => {
      const patch: {
        status?: BookStatus;
        chaptersRead?: number;
        totalChapters?: number | null;
        finishedAt?: number | null;
      } = {};
      if (v.patch.status !== undefined) patch.status = v.patch.status;
      if (v.patch.chaptersRead !== undefined) patch.chaptersRead = v.patch.chaptersRead;
      if (v.patch.totalChapters !== undefined) patch.totalChapters = v.patch.totalChapters;
      if (v.patch.finishedAt !== undefined) patch.finishedAt = v.patch.finishedAt;
      return updateBookFn({ data: { id: v.id, patch } });
    },
    onSuccess: setBooks,
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => removeBookFn({ data: { id } }),
    onSuccess: setBooks,
  });

  const addBook = (g: BookResult, status: BookStatus) =>
    addMutation.mutate({ g, status });
  const updateBook = (id: string, patch: Partial<TrackedBook>) =>
    updateMutation.mutate({ id, patch });
  const removeBook = (id: string) => removeMutation.mutate(id);

  async function logout() {
    await logoutUser();
    await router.invalidate();
    await router.navigate({ to: "/login" });
  }

  const counts = useMemo(
    () => ({
      reading: books.filter((b) => b.status === "reading").length,
      pending: books.filter((b) => b.status === "pending").length,
      finished: books.filter((b) => b.status === "finished").length,
    }),
    [books],
  );

  return (
    <div className="app-glow min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold">My Libros</h1>
          </div>
          <div className="flex items-center gap-3">
            <Button asChild size="icon" variant="ghost" className="h-8 w-8 rounded-full">
              <Link to="/estadisticas" aria-label="Estadísticas" title="Estadísticas">
                <BarChart3 className="h-4 w-4" />
              </Link>
            </Button>
            <Button onClick={() => setSearchOpen(true)} size="sm" className="rounded-full">
              <Plus className="h-4 w-4" /> Añadir
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 rounded-full"
              onClick={logout}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-24 pt-4">
        <Tabs value={tab} onValueChange={(v) => setTab(v as BookStatus)}>
          <TabsList className="grid w-full grid-cols-3 bg-secondary">
            {(["reading", "pending", "finished"] as BookStatus[]).map((s) => (
              <TabsTrigger key={s} value={s} className="text-xs sm:text-sm">
                {STATUS_LABEL[s]}
                <span className="ml-1 opacity-70">{counts[s]}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          {(["reading", "pending", "finished"] as BookStatus[]).map((s) => (
            <TabsContent key={s} value={s} className="mt-4 space-y-3">
              {books.filter((b) => b.status === s).length === 0 ? (
                <EmptyState status={s} onAdd={() => setSearchOpen(true)} />
              ) : (
                <CoverGrid
                  books={books.filter((b) => b.status === s)}
                  onSelect={(b) => setSelectedId(b.id)}
                />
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
          if (!v) setSelectedId(null);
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
    <div className="rounded-2xl border border-dashed border-border bg-card/60 px-4 py-12 text-center">
      <p className="mb-4 text-sm text-muted-foreground">{text}</p>
      <Button size="sm" className="rounded-full" onClick={onAdd}>
        <Plus className="h-4 w-4" /> Añadir
      </Button>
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
  onAdd: (book: BookResult, status: BookStatus) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BookResult[]>([]);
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
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const found = await searchBooks(q);
        if (!stale) setResults(found);
      } catch {
        if (!stale) setError("No se pudo buscar. Revisa tu conexión.");
      } finally {
        if (!stale) setLoading(false);
      }
    }, 400);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Buscar libro</DialogTitle>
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
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="space-y-3">
          {results.map((r) => {
            const added = existingIds.includes(r.id);
            return (
              <div
                key={r.id}
                className="flex gap-3 rounded-xl border border-border p-2"
              >
                {r.thumbnail ? (
                  <img
                    src={r.thumbnail}
                    alt=""
                    loading="lazy"
                    className="h-24 w-16 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-24 w-16 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <BookOpen className="h-4 w-4 text-muted-foreground" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{r.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {r.authors.join(", ") || "Autor desconocido"}
                  </p>
                  {added ? (
                    <p className="mt-2 text-xs text-primary">Añadido</p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(["reading", "pending"] as BookStatus[]).map((s) => (
                        <Button
                          key={s}
                          size="sm"
                          variant="secondary"
                          className="h-7 rounded-full px-3 text-xs"
                          onClick={() => onAdd(r, s)}
                        >
                          {STATUS_LABEL[s]}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function bookPct(b: TrackedBook): number {
  if (b.status === "finished") return 100;
  if (!b.totalChapters) return 0;
  return Math.min(100, Math.round((b.chaptersRead / b.totalChapters) * 100));
}

function bookProgress(b: TrackedBook): string {
  if (b.status === "finished") return "Leído";
  if (b.totalChapters) return `${b.chaptersRead}/${b.totalChapters} caps`;
  return b.chaptersRead > 0 ? `Capítulo ${b.chaptersRead}` : "Sin capítulos";
}

function CoverGrid({
  books,
  onSelect,
}: {
  books: TrackedBook[];
  onSelect: (book: TrackedBook) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      {books.map((b) => (
        <button
          key={b.id}
          type="button"
          onClick={() => onSelect(b)}
          className="group flex flex-col justify-start text-left transition-transform active:scale-[0.98]"
        >
          <div className="poster-shadow relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-muted">
            {b.thumbnail ? (
              <img
                src={b.thumbnail}
                alt={`Portada de ${b.title}`}
                loading="lazy"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-3 text-center text-xs text-muted-foreground">
                {b.title}
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2 pt-8">
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-primary" style={{ width: `${bookPct(b)}%` }} />
              </div>
              <p className="mt-1 text-[10px] text-white/80">{bookProgress(b)}</p>
            </div>
          </div>
          <p className="mt-2 line-clamp-2 text-sm font-medium leading-tight">{b.title}</p>
          {b.authors[0] && (
            <p className="w-full truncate text-xs text-muted-foreground">{b.authors[0]}</p>
          )}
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
  const status = book?.status;
  const chaptersRead = book?.chaptersRead ?? 0;
  const totalChapters = book?.totalChapters ?? null;
  const progress =
    totalChapters && totalChapters > 0
      ? Math.round((chaptersRead / totalChapters) * 100)
      : null;

  const setChapters = (n: number) => {
    if (!book) return;
    const max = totalChapters ?? Infinity;
    onUpdate(book.id, { chaptersRead: Math.max(0, Math.min(n, max)) });
  };

  const moveTo = (to: BookStatus) => {
    if (!book) return;
    onUpdate(book.id, {
      status: to,
      finishedAt: to === "finished" ? Date.now() : null,
    });
    onOpenChange(false);
  };

  const askTotalChapters = () => {
    if (!book) return;
    const v = window.prompt("¿Cuántos capítulos tiene el libro?", "20");
    const n = v ? parseInt(v, 10) : NaN;
    if (!isNaN(n) && n > 0) onUpdate(book.id, { totalChapters: n });
  };

  const actions: {
    to: BookStatus;
    label: string;
    Icon: typeof BookOpen;
  }[] =
    status === "reading"
      ? [
          { to: "finished", label: "Marcar como finalizado", Icon: CheckCircle2 },
          { to: "pending", label: "Pasar a Pendiente", Icon: BookMarked },
        ]
      : status === "pending"
        ? [
            { to: "reading", label: "Empezar a leer", Icon: BookOpen },
            { to: "finished", label: "Marcar como finalizado", Icon: CheckCircle2 },
          ]
        : [
            { to: "reading", label: "Volver a Leyendo", Icon: BookOpen },
            { to: "pending", label: "Pasar a Pendiente", Icon: BookMarked },
          ];

  return (
    <Dialog open={!!book} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle className="text-base leading-snug">
            {book?.title}
          </DialogTitle>
          <DialogDescription>
            {status === "reading"
              ? "Marca por dónde vas y decide qué hacer."
              : status === "pending"
                ? "¿Qué quieres hacer con este pendiente?"
                : "¿Qué quieres hacer con este libro?"}
          </DialogDescription>
        </DialogHeader>

        {status === "reading" && (
          <div className="space-y-2 rounded-xl border border-border bg-secondary/40 p-3">
            <div className="flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7 rounded-full"
                onClick={() => setChapters(chaptersRead - 1)}
                aria-label="Capítulo menos"
              >
                <Minus className="h-3 w-3" />
              </Button>
              <span className="text-xs text-muted-foreground">
                Capítulo{" "}
                <strong className="text-foreground">{chaptersRead}</strong>
                {totalChapters ? ` de ${totalChapters}` : ""}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7 rounded-full"
                onClick={() => setChapters(chaptersRead + 1)}
                aria-label="Capítulo más"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
            {progress !== null && (
              <div className="flex items-center gap-2">
                <Progress value={progress} className="h-1.5 flex-1" />
                <span className="text-xs text-muted-foreground">
                  {progress}%
                </span>
              </div>
            )}
            {!totalChapters && (
              <button
                className="w-full text-center text-xs text-primary underline underline-offset-2"
                onClick={askTotalChapters}
              >
                Indicar nº de capítulos
              </button>
            )}
          </div>
        )}

        <div className="space-y-2">
          {actions.map(({ to, label, Icon }) => (
            <Button
              key={to}
              variant="secondary"
              className="w-full justify-start rounded-full text-xs"
              onClick={() => moveTo(to)}
            >
              <Icon className="mr-1 h-3.5 w-3.5" /> {label}
            </Button>
          ))}
          <Button
            variant="ghost"
            className="w-full justify-start rounded-full text-xs text-destructive"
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
