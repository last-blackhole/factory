import { type Conclusion, concludeDecision, gatePassed } from "@kfc/shared";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { type FormEvent, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Input } from "@/components/ui/input.tsx";
import { Label } from "@/components/ui/label.tsx";
import { NativeSelect } from "@/components/ui/native-select.tsx";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group.tsx";
import { Textarea } from "@/components/ui/textarea.tsx";
import {
  type InitiativeDetail,
  type NewInitiativeDecision,
  useCreateInitiativeDecision,
} from "@/generated/api.ts";
import { useLocale } from "@/i18n/locale.ts";
import { useMessages } from "@/i18n/messages.ts";
import { type DecideFailure, readDecideFailure } from "./apiError.ts";
import { candidateLetter, useApproachLabels } from "./CandidateComparison.tsx";
import { missingGateNames, useGateLabels } from "./GateChecklist.tsx";
import { decisionRoomMessages } from "./messages.ts";

const dontBuild = "dont_build";
// The options are Beautiful UI's approval-card rows; the chosen one is ringed in the brand.
const optionRow =
  "rounded-xl bg-card px-3 py-2.5 font-normal shadow-float-sm ring-1 ring-foreground/[0.07] transition-shadow has-data-checked:ring-2 has-data-checked:ring-brand";
const decidedByKey = "decidedBy";

// The local date as a date input wants it (YYYY-MM-DD); toISOString would give the UTC date.
function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const judgeAfterDays = [7, 14, 28, 56, 90] as const;

// Counted in UTC so a daylight-saving change cannot shift the day.
function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

type Props = {
  initiative: InitiativeDetail;
  // The picked option, or "dont_build". The option cards above pick it too.
  choice: string | null;
  onChoice: (choice: string) => void;
};

// Choosing is display only here: the button is off while the Gate is not in place, but the API is
// what refuses. Whatever it answers is shown.
export function DecideForm({ initiative, choice, onChoice }: Props) {
  const t = useMessages(decisionRoomMessages);
  const [locale] = useLocale();
  const queryClient = useQueryClient();
  const gateLabels = useGateLabels();
  const approachLabel = useApproachLabels();
  const [trial, setTrial] = useState(false);
  const [reason, setReason] = useState("");
  const [decidedBy, setDecidedBy] = useState(() => localStorage.getItem(decidedByKey) ?? "");
  const [scheduledOn, setScheduledOn] = useState(today);
  const [judgeAfter, setJudgeAfter] = useState<number>(28);
  const [incomplete, setIncomplete] = useState(false);
  const [failure, setFailure] = useState<DecideFailure | null>(null);
  const decide = useCreateInitiativeDecision();

  const conclusionLabel: Record<Conclusion, string> = {
    build: t.conclusionBuild,
    reuse: t.conclusionReuse,
    merge: t.conclusionMerge,
    trial: t.conclusionTrial,
    dont_build: t.conclusionDontBuild,
  };

  const chosen = initiative.candidates.find((candidate) => candidate.id === choice);
  const building = chosen !== undefined;
  const passed = gatePassed(initiative.gate);

  const onChoose = (value: string) => {
    onChoice(value);
    if (value === dontBuild) setTrial(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const common = { reason: reason.trim(), decidedBy: decidedBy.trim(), locale };
    let data: NewInitiativeDecision | null = null;
    if (choice === dontBuild) {
      data = { choice: "dont_build", ...common };
    } else if (chosen && scheduledOn) {
      data = {
        choice: trial ? "trial" : "adopt",
        candidateId: chosen.id,
        scheduledOn,
        judgedOn: addDays(scheduledOn, judgeAfter),
        ...common,
      };
    }
    if (data === null || common.reason === "" || common.decidedBy === "") {
      setIncomplete(true);
      return;
    }
    setIncomplete(false);
    setFailure(null);
    localStorage.setItem(decidedByKey, common.decidedBy);
    decide.mutate(
      { id: initiative.id, data },
      {
        onSuccess: async () => {
          setReason("");
          await queryClient.invalidateQueries();
        },
        onError: (error) => setFailure(readDecideFailure(error)),
      },
    );
  };

  const failureText = (current: DecideFailure) => {
    switch (current.kind) {
      case "gate_not_passed":
        return current.gate
          ? t.agreeFailedGate(missingGateNames(current.gate, gateLabels))
          : t.agreeFailed;
      case "decision_conflict":
        return t.agreeFailedConflict;
      case "measurement_required":
        return t.agreeFailedMeasurement;
      case "invalid_candidate":
        return t.agreeFailedCandidate;
      default:
        return t.agreeFailed;
    }
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      {!passed && (
        <Alert variant="destructive" role="note">
          <AlertDescription>
            {t.gateBlocked(missingGateNames(initiative.gate, gateLabels))}
          </AlertDescription>
        </Alert>
      )}
      <fieldset className="grid gap-3">
        <legend className="mb-3 text-sm font-medium">{t.chooseLabel}</legend>
        <RadioGroup value={choice ?? ""} onValueChange={onChoose} className="gap-3">
          {initiative.candidates.map((candidate, index) => (
            <Label key={candidate.id} className={cn(optionRow, "flex-wrap leading-normal")}>
              <RadioGroupItem
                value={candidate.id}
                aria-label={t.optionLabel(candidateLetter(index), candidate.title)}
              />
              <span>{t.optionLabel(candidateLetter(index), candidate.title)}</span>
              <span className="text-muted-foreground">
                {t.arrow(
                  conclusionLabel[
                    concludeDecision({
                      choice: trial && chosen?.id === candidate.id ? "trial" : "adopt",
                      approach: candidate.approach,
                    })
                  ],
                )}{" "}
                ({approachLabel[candidate.approach]})
              </span>
            </Label>
          ))}
          <Label className={optionRow}>
            <RadioGroupItem value={dontBuild} aria-label={t.dontBuild} />
            <span>{t.dontBuild}</span>
          </Label>
        </RadioGroup>
        <Label className="mt-2 flex-wrap leading-normal font-normal">
          <Checkbox
            checked={trial}
            disabled={!building}
            onCheckedChange={setTrial}
            aria-label={t.trial}
          />
          <span>{t.trial}</span>
          {!building && <span className="text-muted-foreground">{t.trialHint}</span>}
        </Label>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="decision-reason">{t.reason}</Label>
          <Textarea
            id="decision-reason"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="decision-by">{t.decidedBy}</Label>
          <Input
            id="decision-by"
            autoComplete="name"
            value={decidedBy}
            onChange={(event) => setDecidedBy(event.target.value)}
          />
        </div>
        {choice !== dontBuild && (
          <>
            <div className="grid gap-2">
              <Label htmlFor="decision-scheduled">{t.scheduledOn}</Label>
              <Input
                id="decision-scheduled"
                type="date"
                value={scheduledOn}
                onChange={(event) => setScheduledOn(event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="decision-judged">{t.judgedOn}</Label>
              <JudgeAfterSelect
                scheduledOn={scheduledOn}
                value={judgeAfter}
                onChange={setJudgeAfter}
              />
            </div>
          </>
        )}
      </div>

      {incomplete && (
        <Alert variant="destructive">
          <AlertDescription>{t.fillIn}</AlertDescription>
        </Alert>
      )}
      {failure && (
        <Alert variant="destructive">
          <AlertDescription>{failureText(failure)}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!passed || decide.isPending}>
          {decide.isPending ? t.agreeing : choice === dontBuild ? t.agreeDontBuild : t.agree}
        </Button>
        {initiative.decision && (
          <span className="text-sm text-muted-foreground">{t.redecideNote}</span>
        )}
      </div>
    </form>
  );
}

type JudgeAfterSelectProps = {
  scheduledOn: string;
  value: number;
  onChange: (days: number) => void;
};

// Each option shows the date it lands on, once the agreed date is set.
function JudgeAfterSelect({ scheduledOn, value, onChange }: JudgeAfterSelectProps) {
  const t = useMessages(decisionRoomMessages);
  return (
    <NativeSelect
      id="decision-judged"
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      {judgeAfterDays.map((days) => (
        <option key={days} value={days}>
          {t.judgedAfter(days)}
          {scheduledOn && ` (${addDays(scheduledOn, days)})`}
        </option>
      ))}
    </NativeSelect>
  );
}
