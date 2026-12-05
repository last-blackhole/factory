import { cn } from "cn";
import { useState } from "react";
import { Badge } from "@/components/ui/badge.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Input } from "@/components/ui/input.tsx";
import { useMessages } from "@/i18n/messages.ts";
import { branchMessages } from "./branchMessages.ts";
import type { BranchId } from "./branches.ts";

// The caller asks these in order. The first is already on the call when the prototype opens.
const questions = [0, 1, 2];

// A working prototype of one branch: Callwell's operator console, built from that branch's model.
// Each one keeps its own state, so switching branches and back starts it again.
export function BranchPrototype({ branch }: { branch: BranchId }) {
  if (branch === "a") return <AnswerList />;
  if (branch === "b") return <AnswerField />;
  return <SpecialistDirectory />;
}

function Console({ nav, children }: { nav: "call" | "specialists"; children: React.ReactNode }) {
  const t = useMessages(branchMessages);
  const items = [
    { key: "call", label: t.navLiveCall },
    { key: "queue", label: t.navQueue, count: 12 },
    { key: "customers", label: t.navCustomers },
    { key: "claims", label: t.navClaims },
  ];
  return (
    <div
      aria-label={t.console}
      role="region"
      className="grid min-h-[26rem] grid-cols-[8.5rem_minmax(0,1fr)] overflow-hidden rounded-lg border bg-card text-sm"
    >
      <nav className="flex flex-col gap-0.5 border-r bg-muted p-2 text-muted-foreground">
        <span className="px-2 pt-1 pb-3 text-sm font-medium text-foreground">Callwell</span>
        {items.map((item) => (
          <span
            key={item.key}
            className={cn(
              "flex items-center justify-between rounded-md px-2 py-1.5",
              item.key === nav && "bg-primary text-primary-foreground",
            )}
          >
            {item.label}
            {item.count && <span className="font-mono text-xs opacity-60">{item.count}</span>}
          </span>
        ))}
        {nav === "specialists" && (
          <span className="flex items-center justify-between rounded-md bg-primary px-2 py-1.5 text-primary-foreground">
            {t.navSpecialists}
            <Badge variant="secondary" className="h-4 px-1 text-[0.65rem]">
              {t.newBadge}
            </Badge>
          </span>
        )}
      </nav>
      <div className="flex min-w-0 flex-col gap-3 p-4">{children}</div>
    </div>
  );
}

function CallHeader({ question }: { question: number }) {
  const t = useMessages(branchMessages);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 animate-pulse rounded-full bg-destructive" />
          {t.liveCall}
        </span>
        <span>{t.caller}</span>
      </div>
      <p className="font-heading text-2xl leading-tight">{t.question(question)}</p>
      <p className="rounded-md border px-3 py-2 text-xs text-muted-foreground">{t.policy}</p>
    </>
  );
}

function NextQuestions({ asked, onAsk }: { asked: number[]; onAsk: (q: number) => void }) {
  const t = useMessages(branchMessages);
  const left = questions.filter((q) => !asked.includes(q));
  if (left.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-mono text-xs text-muted-foreground">{t.nextQuestion}</span>
      <div className="flex flex-wrap gap-1.5">
        {left.map((q) => (
          <Button key={q} variant="outline" size="sm" onClick={() => onAsk(q)}>
            {t.question(q)}
          </Button>
        ))}
      </div>
    </div>
  );
}

// Branch A, Call 1 ── N Answer: every question on the call keeps its own answer, with its source.
function AnswerList() {
  const t = useMessages(branchMessages);
  const [asked, setAsked] = useState([0]);
  const [told, setTold] = useState<number[]>([]);
  const current = asked.at(-1) ?? 0;
  return (
    <Console nav="call">
      <CallHeader question={current} />
      <ol className="flex flex-col gap-2" aria-label={t.answersOnCall(asked.length)}>
        {[...asked].reverse().map((q) => (
          <li
            key={q}
            data-answer={q}
            className={cn(
              "rounded-lg border bg-card p-3",
              q === current && "border-brand ring-1 ring-brand",
            )}
          >
            <span className="font-mono text-xs text-brand">{t.cites(q)}</span>
            <p className="mt-1 text-base leading-snug">{t.answer(q)}</p>
            <div className="mt-2 flex items-center gap-2">
              {told.includes(q) ? (
                <Badge variant="outline" className="border-brand text-brand">
                  {t.told}
                </Badge>
              ) : (
                <Button size="sm" onClick={() => setTold([...told, q])}>
                  {t.readToCaller}
                </Button>
              )}
              {q !== current && (
                <span className="text-xs text-muted-foreground">{t.question(q)}</span>
              )}
            </div>
          </li>
        ))}
      </ol>
      <NextQuestions asked={asked} onAsk={(q) => setAsked([...asked, q])} />
      <Footer answers={asked.length} transfers={0} />
    </Console>
  );
}

// Branch B, fields on Call: one answer per call, so the next question overwrites the last answer.
function AnswerField() {
  const t = useMessages(branchMessages);
  const [asked, setAsked] = useState([0]);
  const current = asked.at(-1) ?? 0;
  const previous = asked.at(-2);
  return (
    <Console nav="call">
      <CallHeader question={current} />
      <div className="flex flex-col gap-1.5">
        <span className="font-mono text-xs text-muted-foreground">{t.fieldLabel}</span>
        <p data-field className="min-h-16 rounded-md border px-3 py-2 text-base leading-snug">
          {t.answer(current)}
        </p>
        {previous !== undefined && (
          <p role="status" className="text-xs text-destructive">
            {t.overwritten(t.answer(previous))}
          </p>
        )}
      </div>
      <NextQuestions asked={asked} onAsk={(q) => setAsked([...asked, q])} />
      <Footer answers={1} transfers={0} />
    </Console>
  );
}

const specialists = [
  { name: "Priya Shah", area: 0, available: true },
  { name: "Marcus Webb", area: 1, available: false },
  { name: "Elena Ruiz", area: 2, available: true },
];

// Branch C, a Specialist table (struck): a directory to transfer from, which is Transfer again.
function SpecialistDirectory() {
  const t = useMessages(branchMessages);
  const [query, setQuery] = useState("");
  const [transfers, setTransfers] = useState(0);
  const shown = specialists.filter((s) =>
    `${s.name} ${t.specialistArea(s.area)}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Console nav="specialists">
      <CallHeader question={0} />
      <Input
        aria-label={t.searchSpecialists}
        placeholder={t.searchSpecialists}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="flex flex-col divide-y rounded-lg border">
        {shown.map((s) => (
          <li key={s.name} className="flex items-center justify-between gap-3 px-3 py-2">
            <div className="min-w-0">
              <p className="font-medium">{s.name}</p>
              <p className="text-xs text-muted-foreground">
                {t.specialistArea(s.area)} · {s.available ? t.available : t.busy}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={!s.available}
              onClick={() => setTransfers(transfers + 1)}
            >
              {t.transfer}
            </Button>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="px-3 py-2 text-xs text-muted-foreground">{t.noMatch}</li>
        )}
      </ul>
      {transfers > 0 && (
        <p role="status" className="text-xs text-destructive">
          {t.transferred(transfers)}
        </p>
      )}
      <Footer answers={0} transfers={transfers} />
    </Console>
  );
}

function Footer({ answers, transfers }: { answers: number; transfers: number }) {
  const t = useMessages(branchMessages);
  return (
    <div className="mt-auto flex gap-3 border-t pt-2 font-mono text-xs text-muted-foreground">
      <span>{t.answersOnCall(answers)}</span>
      <span className={cn(transfers > 0 && "text-destructive")}>{t.transfers(transfers)}</span>
    </div>
  );
}
