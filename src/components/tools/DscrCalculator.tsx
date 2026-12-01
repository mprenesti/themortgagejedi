"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatCurrency } from "@/lib/utils";
import CalculatorEmailCapture from "@/components/tools/CalculatorEmailCapture";
import {
  computeDscr,
  dscrRead,
  type DscrPaymentType,
} from "@/lib/dscr";
import { DSCR_CALCULATOR_EMAIL_TAG } from "@/lib/calculator-email";

function clampPercent(value: number) {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, 100);
}

function clampDownDollars(amount: number, homePrice: number) {
  if (!Number.isFinite(amount) || amount < 0) return 0;
  if (!Number.isFinite(homePrice) || homePrice <= 0) return 0;
  return Math.min(Math.round(amount), Math.round(homePrice));
}

function percentFromDollars(amount: number, homePrice: number) {
  if (homePrice <= 0) return 0;
  return Math.round((amount / homePrice) * 10000) / 100;
}

function dollarsFromPercent(pct: number, homePrice: number) {
  return clampDownDollars((homePrice * clampPercent(pct)) / 100, homePrice);
}

function formatDollarInput(amount: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(amount);
}

function countDigits(value: string) {
  return (value.match(/\d/g) || []).length;
}

function cursorAfterDigits(formatted: string, digitCount: number) {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (formatted[i] >= "0" && formatted[i] <= "9") {
      seen += 1;
      if (seen === digitCount) return i + 1;
    }
  }
  return formatted.length;
}

function sanitizeDollarChange(raw: string, cursor: number) {
  const digitsBefore = countDigits(raw.slice(0, Math.max(cursor, 0)));
  let digits = raw.replace(/[^\d]/g, "");
  if (digits.length > 10) digits = digits.slice(0, 10);
  if (digits === "") return { text: "", cursor: 0, value: null as number | null };
  const value = Number.parseInt(digits, 10);
  if (!Number.isFinite(value) || value < 0) {
    return { text: "", cursor: 0, value: null };
  }
  const text = formatDollarInput(value);
  return { text, cursor: cursorAfterDigits(text, digitsBefore), value };
}

function displayPercent(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Number(value.toFixed(2));
}

function parseRate(raw: string) {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number.parseFloat(trimmed);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function NumberField({
  label,
  value,
  onChange,
  prefix,
  suffix,
  step = 1,
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  step?: number;
  min?: number;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block font-heading text-sm font-medium uppercase tracking-wide text-gray-light">
        {label}
      </span>
      <div className="flex items-center rounded-md border border-white/15 bg-black/60 focus-within:border-gold">
        {prefix ? <span className="pl-3 text-gray-mid">{prefix}</span> : null}
        <input
          type="number"
          min={min}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className="w-full min-w-0 bg-transparent px-3 py-3 text-white focus:outline-none"
        />
        {suffix ? <span className="pr-3 text-gray-mid">{suffix}</span> : null}
      </div>
    </label>
  );
}

function CommaDollarField({
  label,
  text,
  onChange,
  onBlur,
  optional,
}: {
  label: string;
  text: string;
  onChange: (formatted: string, value: number | null) => void;
  onBlur?: () => void;
  optional?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cursorRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    if (cursorRef.current === null || !inputRef.current) return;
    inputRef.current.setSelectionRange(cursorRef.current, cursorRef.current);
    cursorRef.current = null;
  }, [text]);

  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block font-heading text-sm font-medium uppercase tracking-wide text-gray-light">
        {label}
        {optional ? (
          <span className="ml-1 font-normal normal-case tracking-normal text-gray-mid">
            {" "}
            (optional)
          </span>
        ) : null}
      </span>
      <div className="flex items-center rounded-md border border-white/15 bg-black/60 focus-within:border-gold">
        <span className="pl-3 text-gray-mid">$</span>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            const next = sanitizeDollarChange(
              e.target.value,
              e.target.selectionStart ?? e.target.value.length,
            );
            cursorRef.current = next.cursor;
            onChange(next.text, next.value);
            requestAnimationFrame(() => {
              if (cursorRef.current === null || !inputRef.current) return;
              inputRef.current.setSelectionRange(
                cursorRef.current,
                cursorRef.current,
              );
            });
          }}
          onBlur={onBlur}
          className="w-full min-w-0 bg-transparent px-3 py-3 text-white focus:outline-none"
        />
      </div>
    </label>
  );
}

const DEFAULT_DOWN_PCT = 25;

export default function DscrCalculator() {
  const [homePrice, setHomePrice] = useState(0);
  const [priceText, setPriceText] = useState("");
  const [downPct, setDownPct] = useState(DEFAULT_DOWN_PCT);
  const [downAmount, setDownAmount] = useState(0);
  const [dollarText, setDollarText] = useState("");
  const [lastEdited, setLastEdited] = useState<"percent" | "dollars">("percent");
  const [rateText, setRateText] = useState("");
  const [term, setTerm] = useState(30);
  const [paymentType, setPaymentType] = useState<DscrPaymentType>("pi");
  const [rentText, setRentText] = useState("");
  const [monthlyRent, setMonthlyRent] = useState(0);
  const [annualTax, setAnnualTax] = useState(0);
  const [taxText, setTaxText] = useState("");
  const [annualIns, setAnnualIns] = useState(0);
  const [insText, setInsText] = useState("");
  const [monthlyHoa, setMonthlyHoa] = useState(0);
  const [hoaText, setHoaText] = useState("");

  const applyPercent = (rawPct: number) => {
    const pct = clampPercent(rawPct);
    const dollars = dollarsFromPercent(pct, homePrice);
    setLastEdited("percent");
    setDownPct(pct);
    setDownAmount(dollars);
    setDollarText(dollars > 0 ? formatDollarInput(dollars) : "");
  };

  const applyDollars = (formatted: string, parsed: number | null) => {
    setLastEdited("dollars");
    if (parsed === null) {
      setDownAmount(0);
      setDownPct(0);
      setDollarText("");
      return;
    }
    const dollars = clampDownDollars(parsed, homePrice);
    setDownAmount(dollars);
    setDownPct(percentFromDollars(dollars, homePrice));
    setDollarText(dollars === parsed ? formatted : formatDollarInput(dollars));
  };

  const syncDownForPrice = (price: number, capToPrice: boolean) => {
    if (lastEdited === "dollars") {
      const dollars =
        capToPrice && price > 0
          ? clampDownDollars(downAmount, price)
          : downAmount;
      setDownAmount(dollars);
      setDownPct(percentFromDollars(dollars, price));
      setDollarText(dollars > 0 ? formatDollarInput(dollars) : "");
      return;
    }
    const dollars = dollarsFromPercent(downPct, price);
    setDownAmount(dollars);
    setDollarText(dollars > 0 ? formatDollarInput(dollars) : "");
  };

  const applyHomePrice = (
    nextPrice: number,
    formatted?: string,
    capToPrice = formatted === undefined,
  ) => {
    const price = Number.isFinite(nextPrice) && nextPrice > 0 ? nextPrice : 0;
    setHomePrice(price);
    if (formatted !== undefined) {
      setPriceText(formatted);
    } else {
      setPriceText(price > 0 ? formatDollarInput(price) : "");
    }
    syncDownForPrice(price, capToPrice);
  };

  const rate = parseRate(rateText);
  const downPayment =
    lastEdited === "dollars"
      ? downAmount
      : (homePrice * clampPercent(downPct)) / 100;

  const result = useMemo(() => {
    if (rate === null) return null;
    return computeDscr({
      purchasePrice: homePrice,
      downPayment,
      interestRate: rate,
      loanTermYears: term,
      paymentType,
      monthlyRent,
      annualTaxes: annualTax,
      annualInsurance: annualIns,
      monthlyHoa,
    });
  }, [
    homePrice,
    downPayment,
    rate,
    term,
    paymentType,
    monthlyRent,
    annualTax,
    annualIns,
    monthlyHoa,
  ]);

  return (
    <div className="grid min-w-0 gap-8 overflow-x-hidden lg:grid-cols-2">
      <div className="min-w-0 space-y-5 rounded-2xl border border-white/10 bg-charcoal p-6 sm:p-8">
        <CommaDollarField
          label="Purchase Price or Current Value"
          text={priceText}
          onChange={(formatted, value) => applyHomePrice(value ?? 0, formatted)}
          onBlur={() => {
            if (homePrice > 0) syncDownForPrice(homePrice, true);
          }}
        />

        <div>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <CommaDollarField
              label="Down Payment ($)"
              text={dollarText}
              onChange={applyDollars}
            />
            <NumberField
              label="Down Payment (%)"
              value={displayPercent(downPct)}
              onChange={applyPercent}
              suffix="%"
              step={0.01}
              min={0}
            />
          </div>
          <input
            type="range"
            min={0}
            max={50}
            step={1}
            value={Math.min(displayPercent(downPct), 50)}
            onChange={(e) => applyPercent(parseFloat(e.target.value))}
            className="mt-3 w-full accent-gold"
          />
          <p className="mt-1 text-sm text-gray-mid">
            {formatCurrency(downPayment)} down
            {homePrice > 0
              ? ` · ${formatCurrency(Math.max(homePrice - Math.min(downPayment, homePrice), 0))} loan`
              : ""}
          </p>
        </div>

        <label className="block min-w-0">
          <span className="mb-1.5 block font-heading text-sm font-medium uppercase tracking-wide text-gray-light">
            Interest Rate
          </span>
          <div className="flex items-center rounded-md border border-white/15 bg-black/60 focus-within:border-gold">
            <input
              type="number"
              min={0}
              step={0.125}
              value={rateText}
              placeholder="Enter a rate"
              onChange={(e) => setRateText(e.target.value)}
              className="w-full min-w-0 bg-transparent px-3 py-3 text-white placeholder:text-gray-mid focus:outline-none"
            />
            <span className="pr-3 text-gray-mid">%</span>
          </div>
        </label>

        <label className="block min-w-0">
          <span className="mb-1.5 block font-heading text-sm font-medium uppercase tracking-wide text-gray-light">
            Loan Term
          </span>
          <select
            value={term}
            onChange={(e) => setTerm(parseInt(e.target.value, 10))}
            className="w-full rounded-md border border-white/15 bg-black/60 px-3 py-3 text-white focus:border-gold focus:outline-none"
          >
            {[30, 25, 20, 15].map((t) => (
              <option key={t} value={t}>
                {t} years
              </option>
            ))}
          </select>
        </label>

        <fieldset className="min-w-0">
          <legend className="mb-1.5 font-heading text-sm font-medium uppercase tracking-wide text-gray-light">
            Payment Type
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(
              [
                { id: "pi", label: "Principal and interest" },
                { id: "io", label: "Interest only" },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setPaymentType(option.id)}
                className={`rounded-md border px-3 py-3 text-left text-sm font-semibold transition-colors ${
                  paymentType === option.id
                    ? "border-gold bg-gold/10 text-gold"
                    : "border-white/15 bg-black/60 text-gray-light hover:border-gold/40"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <CommaDollarField
          label="Monthly Rent"
          text={rentText}
          onChange={(formatted, value) => {
            setRentText(formatted);
            setMonthlyRent(value ?? 0);
          }}
        />

        <div className="grid min-w-0 gap-5 sm:grid-cols-2">
          <CommaDollarField
            label="Annual Property Taxes"
            text={taxText}
            onChange={(formatted, value) => {
              setTaxText(formatted);
              setAnnualTax(value ?? 0);
            }}
          />
          <CommaDollarField
            label="Annual Homeowners Insurance"
            text={insText}
            onChange={(formatted, value) => {
              setInsText(formatted);
              setAnnualIns(value ?? 0);
            }}
          />
        </div>

        <CommaDollarField
          label="Monthly HOA"
          text={hoaText}
          optional
          onChange={(formatted, value) => {
            setHoaText(formatted);
            setMonthlyHoa(value ?? 0);
          }}
        />
      </div>

      <div className="min-w-0 space-y-4">
        {result ? (
          <>
            <div className="rounded-2xl border border-gold/30 bg-gradient-to-b from-charcoal to-black p-6 sm:p-8">
              <p className="font-heading text-sm font-semibold uppercase tracking-wide text-gray-light">
                DSCR
              </p>
              <p className="mt-1 font-heading text-5xl font-bold text-gold">
                {result.dscr.toFixed(2)}
              </p>
              <p className="mt-3 text-lg text-white">{dscrRead(result.dscr)}</p>
              <p className="mt-3 text-sm text-gray-mid">
                Estimate only. Not a loan offer. Guidelines vary by lender.
              </p>

              <dl className="mt-6 space-y-3 border-t border-white/10 pt-5">
                <Row
                  label="Loan amount"
                  value={formatCurrency(result.loanAmount)}
                />
                <Row label="LTV" value={`${result.ltv.toFixed(2)}%`} />
                <Row
                  label={
                    paymentType === "io"
                      ? "Monthly interest only"
                      : "Monthly P&I"
                  }
                  value={formatCurrency(result.monthlyPi)}
                />
                <Row
                  label="Total PITIA"
                  value={formatCurrency(result.pitia)}
                />
                <Row
                  label="Monthly cash flow"
                  value={formatCurrency(result.monthlyCashFlow)}
                />
                <Row
                  label="Rent for 1.00 DSCR"
                  value={formatCurrency(result.breakEvenRent100)}
                />
                <Row
                  label="Rent for 1.25 DSCR"
                  value={formatCurrency(result.breakEvenRent125)}
                />
              </dl>
            </div>

            <CalculatorEmailCapture
              leadTag={DSCR_CALCULATOR_EMAIL_TAG}
              snapshot={{
                calculatorName: "DSCR Calculator",
                homePrice,
                downPayment,
                downPercent: displayPercent(downPct),
                loanAmount: result.loanAmount,
                loanTermYears: term,
                interestRate: rate ?? 0,
                monthlyPi: result.monthlyPi,
                monthlyTax: result.monthlyTax,
                monthlyInsurance: result.monthlyInsurance,
                monthlyPmi: null,
                monthlyTotal: result.pitia,
                monthlyRent,
                monthlyHoa,
                dscr: result.dscr,
                monthlyCashFlow: result.monthlyCashFlow,
                paymentType,
                leadTag: DSCR_CALCULATOR_EMAIL_TAG,
              }}
            />
          </>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-charcoal p-6 sm:p-8">
            <p className="font-heading text-sm font-semibold uppercase tracking-wide text-gray-light">
              DSCR
            </p>
            <p className="mt-3 text-gray-light">
              Enter purchase price, interest rate, and monthly rent to see your
              ratio.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <dt className="text-gray-light">{label}</dt>
      <dd className="font-heading font-semibold text-white">{value}</dd>
    </div>
  );
}
