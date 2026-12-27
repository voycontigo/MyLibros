import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookCheck,
  BookOpen,
  Flame,
  Library,
  NotebookPen,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import type { TrackedBook } from "@/lib/books";
import { fetchBooks, resetStats } from "@/lib/api";

export const Route = createFileRoute("/estadisticas")({
  beforeLoad: ({ context }) => {
    if (!context.user) throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "Estadísticas — My Libros" },
      {
        name: "description",
        content:
          "Tus estadísticas de lectura: libros finalizados, páginas leídas y tu ritmo de lectura.",
      },
      { property: "og:title", content: "Estadísticas — My Libros" },
      {
        property: "og:description",
        content: "Tus estadísticas de lectura y tu ritmo de lectura.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Estadisticas,
});

const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

function Estadisticas() {
  const qc = useQueryClient();
  const [confirmReset, setConfirmReset] = useState(false);

  const booksQuery = useQuery({
    queryKey: ["books"],
    queryFn: () => fetchBooks(),
  });
  const books = useMemo<TrackedBook[]>(() => booksQuery.data ?? [], [booksQuery.data]);

  const resetMutation = useMutation({
    mutationFn: () => resetStats(),
    onSuccess: (list) => {
      qc.setQueryData(["books"], list);
      setConfirmReset(false);
    },
  });

  const stats = useMemo(() => {
    const now = new Date();
    const yearAgo = now.getTime() - 365 * 24 * 60 * 60 * 1000;
    const finished = books.filter((b) => b.status === "finished");
    const finishedYear = finished.filter(
      (b) => b.finishedAt && b.finishedAt >= yearAgo,
    );
    const pagesYear = finishedYear.reduce(
      (acc, b) => acc + (b.pageCount ?? 0),
      0,
    );
    const chaptersTotal = books.reduce((acc, b) => acc + b.chaptersRead, 0);

    // Libros por mes (últimos 12 meses)
    const byMonth: { label: string; count: number }[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = d.getTime();
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
      const count = finished.filter(
        (b) => b.finishedAt && b.finishedAt >= start && b.finishedAt < end,
      ).length;
      byMonth.push({ label: MESES[d.getMonth()] ?? "", count });
    }
    const maxMonth = Math.max(1, ...byMonth.map((m) => m.count));

    // Ritmo: libros/mes en el último año
    const pace = finishedYear.length / 12;

    // Mensaje motivador
    let message: string;
    if (finishedYear.length === 0)
      message =
        "Aún no has finalizado ningún libro este año. ¡El primero está más cerca de lo que crees!";
    else if (finishedYear.length < 6)
      message = `Llevas ${finishedYear.length} ${finishedYear.length === 1 ? "libro" : "libros"} en el último año. ¡Buen comienzo, sigue así!`;
    else if (finishedYear.length < 12)
      message = `${finishedYear.length} libros en un año: casi uno al mes. ¡Vas genial!`;
    else
      message = `${finishedYear.length} libros en un año. ¡Eres una máquina de leer!`;

    return {
      finishedTotal: finished.length,
      finishedYear: finishedYear.length,
      pagesYear,
      chaptersTotal,
      reading: books.filter((b) => b.status === "reading").length,
      pending: books.filter((b) => b.status === "pending").length,
      byMonth,
      maxMonth,
      pace,
      message,
    };
  }, [books]);

  return (
    <div className="app-glow min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border/60 bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <Link
            to="/"
            className="rounded-full p-1.5 hover:bg-secondary"
            aria-label="Volver"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-lg font-semibold">
            Estadísticas
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pb-24 pt-6">
        {/* Mensaje motivador */}
        <div className="rounded-2xl bg-primary p-5 text-primary-foreground shadow-sm">
          <div className="flex items-start gap-3">
            <Flame className="mt-0.5 h-6 w-6 shrink-0" />
            <p className="font-display text-lg font-semibold leading-snug">
              {stats.message}
            </p>
          </div>
        </div>

        {/* Tarjetas de números */}
        <div className="grid grid-cols-2 gap-3">
          <StatCard
            icon={<BookCheck className="h-5 w-5 text-primary" />}
            value={stats.finishedYear}
            label="Libros finalizados (último año)"
          />
          <StatCard
            icon={<Library className="h-5 w-5 text-primary" />}
            value={stats.finishedTotal}
            label="Libros finalizados en total"
          />
          <StatCard
            icon={<NotebookPen className="h-5 w-5 text-primary" />}
            value={stats.pagesYear.toLocaleString("es")}
            label="Páginas leídas (último año)"
          />
          <StatCard
            icon={<TrendingUp className="h-5 w-5 text-primary" />}
            value={stats.pace.toFixed(1)}
            label="Libros por mes (media anual)"
          />
        </div>

        {/* Gráfico por mes */}
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="font-semibold">
            Libros finalizados por mes
          </h2>
          <p className="text-xs text-muted-foreground">Últimos 12 meses</p>
          <div className="mt-4 flex h-36 items-end gap-1.5">
            {stats.byMonth.map((m, i) => (
              <div key={i} className="flex h-full flex-1 flex-col items-center gap-1">
                <span className="text-[10px] font-semibold text-foreground">
                  {m.count > 0 ? m.count : ""}
                </span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t bg-primary"
                    style={{
                      height: `${Math.max(2, (m.count / stats.maxMonth) * 100)}%`,
                    }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {m.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* En curso */}
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="font-semibold">Ahora mismo</h2>
          <div className="mt-3 flex items-center gap-6 text-sm">
            <span className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              <strong>{stats.reading}</strong> en lectura
            </span>
            <span className="flex items-center gap-2">
              <Library className="h-4 w-4 text-primary" />
              <strong>{stats.pending}</strong> pendientes
            </span>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Has leído {stats.chaptersTotal} capítulos en total entre todos tus
            libros.
          </p>
        </section>

        {/* Resetear estadísticas */}
        <section className="pt-2 text-center">
          {confirmReset ? (
            <div className="inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-lg border border-border bg-card px-4 py-2.5 text-sm">
              <span className="text-muted-foreground">
                ¿Poner los contadores a cero? Tus libros no se borran.
              </span>
              <span className="flex items-center gap-3">
                <button
                  onClick={() => resetMutation.mutate()}
                  disabled={resetMutation.isPending}
                  className="font-semibold text-destructive transition-colors hover:text-destructive/80 disabled:opacity-50"
                >
                  Sí, resetear
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="text-muted-foreground transition-colors hover:text-foreground"
                >
                  Cancelar
                </button>
              </span>
            </div>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="mx-auto flex items-center gap-1.5 text-xs text-muted-foreground/70 transition-colors hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Resetear estadísticas
            </button>
          )}
        </section>
      </main>
    </div>
  );
}

function StatCard({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string | number;
  label: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      {icon}
      <p className="mt-2 font-display text-3xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
