import {
  Input,
  Link,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  ToggleGroup,
  ToggleGroupItem,
} from '@ref0/ui';
import { countOf } from '@ref0/ui/lib';
import { useState } from 'react';

import { Fold } from '../fold';
import { dateWords } from '../reports/report-words';
import { InsetTile, TileLabel } from '../inset-tile';
import { ReportCard } from '../reports/report-card';
import {
  besideOf,
  billedMinutes,
  choicesOn,
  dollarsWords,
  monthOf,
  type Priced,
  pricedOf,
  pricedSystems,
  type ProviderSearch,
  type SizeChoice,
  USUAL_MINUTES,
  USUAL_RUNS,
} from './price-view';
import { RunnerLabel } from './runner-label';
import { billedWords, perMinuteWords, type Runner, systemWords } from './runners';
import { priceRatioWords, rankWords, VersusBars } from './versus-bars';

/** A size's name in the size picker: its words, or "Custom size (per vCPU)" for a per-vCPU rate. */
const choiceWords = ({ line, perVcpu }: SizeChoice) =>
  perVcpu
    ? 'Custom size (per vCPU)'
    : line.label === undefined
      ? line.size
      : `${line.size} · ${line.label}`;

/** Minutes in words: "2.5 min", "1 min". */
const minutesWords = (minutes: number) => `${Number(minutes.toFixed(2))} min`;

interface NumberFieldProps {
  readonly label: string;
  readonly value: number;
  readonly step: number;
  readonly whole: boolean;
  readonly onValue: (value: number) => void;
}

/**
 * A number field whose words the visitor owns while they type, which tells the page each number
 * it reads, so "2." doesn't snap back to "2".
 */
function NumberField({ label, value, step, whole, onValue }: NumberFieldProps) {
  const [words, setWords] = useState(String(value));

  return (
    <Input
      label={label}
      inputMode={whole ? 'numeric' : 'decimal'}
      type="number"
      min={step}
      step={step}
      value={words}
      onChange={(event) => {
        const next = event.currentTarget.value;
        setWords(next);
        const number = Number(next);
        if (next !== '' && number > 0 && (!whole || Number.isInteger(number))) onValue(number);
      }}
      className="w-full font-mono text-mono-s tabular-nums"
    />
  );
}

/** One amount on another provider, beside the page's own. */
interface Theirs {
  readonly name: string;
  readonly usd: number;
}

interface AmountProps {
  readonly label: string;
  readonly ours: number;
  readonly theirs: ReadonlyArray<Theirs>;
  readonly runner: Runner;
  readonly detail?: string | undefined;
}

/**
 * One worked-out amount: what it's of, the provider's, and each compared provider's beside it, one
 * in words, several by where it places.
 */
function Amount({ label, ours, theirs, runner, detail }: AmountProps) {
  const [only] = theirs;
  const words =
    theirs.length > 1
      ? rankWords(
          ours,
          theirs.map(({ usd }) => usd),
          { best: 'cheapest', worst: 'priciest', lower: true },
        )
      : only === undefined
        ? undefined
        : `${priceRatioWords(ours, only.usd)} ${only.name}`;

  return (
    <InsetTile className="flex flex-col gap-2 p-3">
      <TileLabel>{label}</TileLabel>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-mono text-h3 font-medium tabular-nums">{dollarsWords(ours)}</span>
        {words !== undefined && <span className="text-body-s text-muted-foreground">{words}</span>}
      </p>
      {detail !== undefined && <p className="text-caption text-muted-foreground">{detail}</p>}
      {theirs.length > 0 && (
        <VersusBars
          ours={{ name: runner.name, value: ours, words: dollarsWords(ours) }}
          theirs={theirs.map(({ name, usd }) => ({ name, value: usd, words: dollarsWords(usd) }))}
        />
      )}
    </InsetTile>
  );
}

interface EveryPriceProps {
  readonly runner: Runner;
}

/**
 * Every list price the catalogue holds for the provider, a row each. Past five, it's held to its
 * first rows, the last fading under a scrim with Show more, as a long prompt is.
 */
function EveryPrice({ runner }: EveryPriceProps) {
  return (
    <section aria-labelledby="every-price" className="flex flex-col gap-2">
      <h3 id="every-price" className="flex items-center gap-2 text-body-s font-medium">
        All list prices
        <span className="font-mono text-mono-s font-normal text-muted-foreground tabular-nums">
          {runner.prices.length}
        </span>
      </h3>
      <Fold height="max-h-64">
        {/* Its frame scrolls across, so it would shrink to the fold and hide what overflows. */}
        <Table containerClassName="shrink-0">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-0">Platform</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>Label</TableHead>
              <TableHead className="pr-0 text-right">Per minute</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {runner.prices.map((line) => (
              <TableRow key={`${line.system} ${line.size} ${line.label ?? ''}`}>
                <TableCell className="pl-0">{systemWords[line.system]}</TableCell>
                <TableCell>{line.size}</TableCell>
                <TableCell className="py-1.5">
                  {line.label === undefined ? (
                    <span className="text-muted-foreground">–</span>
                  ) : (
                    <RunnerLabel label={line.label} />
                  )}
                </TableCell>
                <TableCell className="pr-0 text-right font-mono text-mono-s tabular-nums">
                  {line.usd === null ? (
                    <span className="text-faint">
                      <span aria-hidden="true">·</span>
                      <span className="sr-only">Not listed</span>
                    </span>
                  ) : (
                    perMinuteWords(line.usd)
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Fold>
    </section>
  );
}

interface PickersProps {
  readonly runner: Runner;
  readonly priced: Priced;
  readonly search: ProviderSearch;
  readonly onSearch: (search: ProviderSearch) => void;
}

/** The pickers: a system, a size of it, and the vCPUs where the size is a price a vCPU. */
function Pickers({ runner, priced, search, onSearch }: PickersProps) {
  const systems = pricedSystems(runner);
  const choices = choicesOn(runner, priced.system);

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <span id="price-system" className="text-body-s font-medium">
          Platform
        </span>
        <ToggleGroup
          aria-labelledby="price-system"
          variant="segmented"
          size="sm"
          value={[priced.system]}
          onValueChange={(value: ReadonlyArray<string>) => {
            const system = systems.find((each) => each === value[0]);
            if (system !== undefined)
              onSearch({ ...search, system, size: undefined, vcpus: undefined });
          }}
          className="flex-wrap"
        >
          {systems.map((system) => (
            <ToggleGroupItem key={system} value={system}>
              {systemWords[system]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span id="price-size" className="text-body-s font-medium">
          Size
        </span>
        <Select<string>
          value={priced.choice.key}
          onValueChange={(key) => {
            if (key !== null) onSearch({ ...search, size: key, vcpus: undefined });
          }}
        >
          <SelectTrigger aria-labelledby="price-size" className="w-full min-w-0 sm:w-64">
            <SelectValue>
              {(key: string) => {
                const choice = choices.find((each) => each.key === key);

                return choice === undefined ? key : choiceWords(choice);
              }}
            </SelectValue>
          </SelectTrigger>
          <SelectContent aria-label="Sizes" align="start">
            {choices.map((choice) => (
              <SelectItem key={choice.key} value={choice.key}>
                <span className="flex w-full items-baseline justify-between gap-4">
                  {choiceWords(choice)}
                  <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
                    {perMinuteWords(choice.line.usd ?? 0)}
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {priced.choice.perVcpu && (
        <div className="w-28">
          <NumberField
            key={`${priced.system} vcpus`}
            label="vCPUs"
            value={priced.vcpus ?? 4}
            step={1}
            whole
            onValue={(vcpus) => onSearch({ ...search, vcpus })}
          />
        </div>
      )}
    </>
  );
}

interface PriceCardProps {
  readonly runner: Runner;
  readonly compared: ReadonlyArray<Runner>;
  readonly search: ProviderSearch;
  readonly onSearch: (search: ProviderSearch) => void;
}

/**
 * The provider's price, worked out for the visitor: they pick a system and a size, and put in a
 * job's minutes and its runs a month; the card gives the price a minute, a job and a month, each
 * beside every compared provider's for the same size, or its nearest, billed as each bills. Every list price is
 * under it, past five held under a scrim with Show more. The picks are the page's query, so a price can be shared.
 */
export function PriceCard({ runner, compared, search, onSearch }: PriceCardProps) {
  const priced = pricedOf(runner, search);
  const minutes = search.minutes ?? USUAL_MINUTES;
  const runs = search.runs ?? USUAL_RUNS;
  const besides =
    priced === undefined
      ? []
      : compared.flatMap((other) => besideOf(other, priced.system, priced.vcpus) ?? []);
  const each = (count: number): ReadonlyArray<Theirs> =>
    besides.map((beside) => ({
      name: beside.runner.name,
      usd: monthOf(beside.runner, beside.usd, minutes, count),
    }));
  const billed = billedWords(runner);

  return (
    <ReportCard
      id="price"
      title="Pricing"
      description="List prices in USD, before free minutes, discounts or monthly fees."
      about="About Pricing"
    >
      {priced === undefined ? (
        <p className="text-body-s text-muted-foreground">
          {runner.name} doesn&rsquo;t list per-minute job prices.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <Pickers runner={runner} priced={priced} search={search} onSearch={onSearch} />
            <div className="flex gap-3">
              <div className="w-28">
                <NumberField
                  label="Job minutes"
                  value={minutes}
                  step={0.5}
                  whole={false}
                  onValue={(next) => onSearch({ ...search, minutes: next })}
                />
              </div>
              <div className="w-32">
                <NumberField
                  label="Runs per month"
                  value={runs}
                  step={100}
                  whole
                  onValue={(next) => onSearch({ ...search, runs: next })}
                />
              </div>
            </div>
          </div>

          <div aria-live="polite" className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <Amount
              label="Per minute"
              ours={priced.usd}
              theirs={besides.map((beside) => ({ name: beside.runner.name, usd: beside.usd }))}
              runner={runner}
              detail={
                besides.length === 0
                  ? undefined
                  : `vs. ${besides
                      .map(
                        (beside) =>
                          `${beside.runner.name}${beside.same ? '' : ' nearest'} (${countOf(beside.vcpus, 'vCPU', 'vCPUs')}${beside.label === undefined ? '' : `: ${beside.label}`})`,
                      )
                      .join('; ')}`
              }
            />
            <Amount
              label={`Per job (${minutesWords(minutes)})`}
              ours={monthOf(runner, priced.usd, minutes, 1)}
              theirs={each(1)}
              runner={runner}
              detail={[
                `Billed ${minutesWords(billedMinutes(runner, minutes))} (${billed ?? 'increment unknown'})`,
                ...besides.map(
                  (beside) =>
                    `${minutesWords(billedMinutes(beside.runner, minutes))} on ${beside.runner.name}`,
                ),
              ].join('; ')}
            />
            <Amount
              label={`${runs.toLocaleString('en-US')} runs per month`}
              ours={monthOf(runner, priced.usd, minutes, runs)}
              theirs={each(runs)}
              runner={runner}
            />
          </div>

          {priced.choice.line.label !== undefined && (
            <p className="flex flex-wrap items-center gap-2 text-body-s text-muted-foreground">
              Runner label: <RunnerLabel label={priced.choice.line.label} />
            </p>
          )}
        </>
      )}

      {runner.prices.length > 0 && <EveryPrice runner={runner} />}

      <p className="max-w-[44rem] text-caption text-muted-foreground">
        {runner.note !== undefined && <>{runner.note} </>}
        Read <time dateTime={runner.read}>{dateWords(runner.read)}</time> from the{' '}
        <Link href={runner.pricePage}>pricing page</Link>.
      </p>
    </ReportCard>
  );
}
