"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import Button from "./ui/Button";
import { inputCls, labelCls } from "./useLeadSubmit";
import { site, waLink } from "@/lib/site";
import {
  SLOTS,
  MEETING_MODES,
  upcomingDays,
  toISODate,
  isSlotHeld,
  makeReference,
  getBookings,
  saveBooking,
  formatLongDate,
  slotLabel,
  type Booking,
  type MeetingMode,
} from "@/lib/booking";

type Step = "date" | "time" | "details" | "done";

export default function BookingSystem() {
  // Dates depend on "today", so they're generated after mount to keep the
  // server and client markup identical.
  const [mounted, setMounted] = useState(false);
  const [days, setDays] = useState<Date[]>([]);
  const [mine, setMine] = useState<Booking[]>([]);

  const [step, setStep] = useState<Step>("date");
  const [dateISO, setDateISO] = useState<string>("");
  const [time, setTime] = useState<string>("");
  const [mode, setMode] = useState<MeetingMode>("in-person");
  const [form, setForm] = useState({ name: "", email: "", phone: "", note: "" });
  const [confirmed, setConfirmed] = useState<Booking | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDays(upcomingDays(12));
    setMine(getBookings());
    setMounted(true);
  }, []);

  const selectedDate = useMemo(
    () => days.find((d) => toISODate(d) === dateISO),
    [days, dateISO],
  );

  const takenTimes = useMemo(() => {
    const own = mine.filter((b) => b.dateISO === dateISO).map((b) => b.time);
    return new Set(own);
  }, [mine, dateISO]);

  function slotState(t: string): "free" | "held" | "yours" {
    if (takenTimes.has(t)) return "yours";
    if (dateISO && isSlotHeld(dateISO, t)) return "held";
    return "free";
  }

  const availableCount = (d: Date) =>
    SLOTS.filter((s) => !isSlotHeld(toISODate(d), s.time)).length;

  const set =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onConfirm(e: FormEvent) {
    e.preventDefault();
    if (!dateISO || !time) return;
    setSaving(true);

    const booking: Booking = {
      reference: makeReference(dateISO, time),
      dateISO,
      time,
      mode,
      ...form,
      createdAt: new Date().toISOString(),
    };

    // Stands in for the network round-trip a real scheduler would make.
    await new Promise((r) => setTimeout(r, 700));
    saveBooking(booking);
    setMine(getBookings());
    setConfirmed(booking);
    setStep("done");
    setSaving(false);
  }

  function reset() {
    setStep("date");
    setDateISO("");
    setTime("");
    setConfirmed(null);
    setForm({ name: "", email: "", phone: "", note: "" });
  }

  if (!mounted) {
    return (
      <div className="glass flex min-h-[420px] items-center justify-center rounded-2xl">
        <span className="eyebrow animate-pulse-soft">Loading availability…</span>
      </div>
    );
  }

  const steps: { id: Step; label: string }[] = [
    { id: "date", label: "Date" },
    { id: "time", label: "Time" },
    { id: "details", label: "Details" },
  ];
  const stepIndex = step === "done" ? 3 : steps.findIndex((s) => s.id === step);

  return (
    <div className="glass overflow-hidden rounded-2xl">
      {/* Progress */}
      {step !== "done" && (
        <div className="border-b border-line px-6 pt-6 sm:px-8">
          <div className="flex justify-between">
            {steps.map((s, i) => (
              <span
                key={s.id}
                className={`text-[0.6rem] uppercase tracking-[0.22em] ${
                  i <= stepIndex ? "text-gold" : "text-ink-faint"
                }`}
              >
                {i + 1}. {s.label}
              </span>
            ))}
          </div>
          <div className="mt-3 h-px w-full bg-line">
            <motion.div
              className="h-px bg-gold"
              animate={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        </div>
      )}

      <div className="p-6 sm:p-8">
        {/*
          No `mode="wait"` here. With an exiting keyed child it can strand the
          old panel on screen while the new one never mounts, which leaves the
          booking flow looking frozen. A plain keyed remount is always correct.
        */}
        <AnimatePresence initial={false}>
          {/* ---------- Step 1: date ---------- */}
          {step === "date" && (
            <motion.div
              key="date"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
            >
              <h3 className="font-display text-2xl text-cream">Choose a day</h3>
              <p className="mt-1.5 text-sm text-ink-dim">
                Consultations run Monday to Saturday. Pick a day that suits you.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {days.map((d) => {
                  const iso = toISODate(d);
                  const free = availableCount(d);
                  const isSelected = iso === dateISO;
                  return (
                    <button
                      key={iso}
                      type="button"
                      disabled={free === 0}
                      aria-label={`${formatLongDate(d)} — ${free} ${free === 1 ? "slot" : "slots"} available`}
                      onClick={() => {
                        setDateISO(iso);
                        setTime("");
                        setStep("time");
                      }}
                      className={`rounded-xl border p-3.5 text-left transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-40 ${
                        isSelected
                          ? "border-gold bg-gold/10"
                          : "border-line bg-canvas-raised hover:border-gold/50"
                      }`}
                    >
                      <span className="block text-[0.62rem] uppercase tracking-[0.2em] text-ink-faint">
                        {d.toLocaleDateString("en-SG", { weekday: "short" })}
                      </span>
                      <span className="mt-1 block font-display text-2xl text-cream">
                        {d.getDate()}
                      </span>
                      <span className="block text-[0.62rem] uppercase tracking-[0.14em] text-ink-faint">
                        {d.toLocaleDateString("en-SG", { month: "short" })}
                      </span>
                      <span
                        className={`mt-2 block text-[0.62rem] ${
                          free > 2 ? "text-gold" : "text-ink-faint"
                        }`}
                      >
                        {free} {free === 1 ? "slot" : "slots"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* ---------- Step 2: time ---------- */}
          {step === "time" && selectedDate && (
            <motion.div
              key="time"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
            >
              <h3 className="font-display text-2xl text-cream">Choose a time</h3>
              <p className="mt-1.5 text-sm text-ink-dim">{formatLongDate(selectedDate)}</p>

              <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {SLOTS.map((s) => {
                  const state = slotState(s.time);
                  const disabled = state !== "free";
                  return (
                    <button
                      key={s.time}
                      type="button"
                      disabled={disabled}
                      aria-label={`${s.label}${state === "yours" ? " — already booked by you" : state === "held" ? " — unavailable" : ""}`}
                      onClick={() => {
                        setTime(s.time);
                        setStep("details");
                      }}
                      className={`rounded-xl border px-3 py-4 text-center transition-all duration-300 ${
                        time === s.time
                          ? "border-gold bg-gold/10 text-gold"
                          : disabled
                            ? "cursor-not-allowed border-line bg-canvas-raised text-ink-faint line-through opacity-50"
                            : "border-line bg-canvas-raised text-cream hover:border-gold/50 hover:text-gold"
                      }`}
                    >
                      <span className="block text-[0.95rem]">{s.label}</span>
                      {state === "yours" && (
                        <span className="mt-1 block text-[0.58rem] uppercase tracking-[0.16em] text-gold no-underline">
                          Booked by you
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-7 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("date")}
                  className="text-[0.68rem] uppercase tracking-[0.2em] text-ink-dim transition-colors hover:text-cream"
                >
                  ← Change day
                </button>
                <p className="text-xs text-ink-faint">Each consultation runs about 45 minutes.</p>
              </div>
            </motion.div>
          )}

          {/* ---------- Step 3: details ---------- */}
          {step === "details" && selectedDate && (
            <motion.div
              key="details"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
            >
              <h3 className="font-display text-2xl text-cream">Your details</h3>
              <p className="mt-1.5 text-sm text-gold">
                {formatLongDate(selectedDate)} at {slotLabel(time)}
              </p>

              <form onSubmit={onConfirm} className="mt-6 space-y-5">
                <div>
                  <span className={labelCls}>How would you like to meet?</span>
                  <div className="grid gap-2.5 sm:grid-cols-3">
                    {MEETING_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`rounded-lg border px-3 py-3 text-left transition-all duration-300 ${
                          mode === m.id
                            ? "border-gold bg-gold/10"
                            : "border-line bg-canvas-raised hover:border-line-strong"
                        }`}
                      >
                        <span
                          className={`block text-sm ${mode === m.id ? "text-gold" : "text-cream"}`}
                        >
                          {m.label}
                        </span>
                        <span className="mt-0.5 block text-[0.68rem] leading-snug text-ink-faint">
                          {m.detail}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="bk-name" className={labelCls}>
                      Name
                    </label>
                    <input
                      id="bk-name"
                      required
                      value={form.name}
                      onChange={set("name")}
                      className={inputCls}
                      autoComplete="name"
                    />
                  </div>
                  <div>
                    <label htmlFor="bk-phone" className={labelCls}>
                      Phone
                    </label>
                    <input
                      id="bk-phone"
                      required
                      value={form.phone}
                      onChange={set("phone")}
                      className={inputCls}
                      autoComplete="tel"
                      inputMode="tel"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="bk-email" className={labelCls}>
                    Email
                  </label>
                  <input
                    id="bk-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={set("email")}
                    className={inputCls}
                    autoComplete="email"
                  />
                </div>

                <div>
                  <label htmlFor="bk-note" className={labelCls}>
                    What would you like to discuss?{" "}
                    <span className="normal-case text-ink-faint">(optional)</span>
                  </label>
                  <textarea
                    id="bk-note"
                    rows={3}
                    value={form.note}
                    onChange={set("note")}
                    className={`${inputCls} resize-none`}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep("time")}
                    className="text-[0.68rem] uppercase tracking-[0.2em] text-ink-dim transition-colors hover:text-cream"
                  >
                    ← Change time
                  </button>
                  <Button type="submit" size="lg" disabled={saving}>
                    {saving ? "Confirming…" : "Confirm Booking"}
                  </Button>
                </div>
              </form>
            </motion.div>
          )}

          {/* ---------- Step 4: confirmation ---------- */}
          {step === "done" && confirmed && (
            <motion.div
              key="done"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="text-center"
            >
              <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-gold/50 bg-gold/10">
                <svg
                  viewBox="0 0 24 24"
                  className="h-7 w-7 fill-none stroke-gold"
                  strokeWidth="1.8"
                  aria-hidden
                >
                  <path d="M4 12.5l5 5L20 6.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>

              <h3 className="font-display text-3xl text-cream">You&apos;re booked in.</h3>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-ink-dim">
                A confirmation is on its way to {confirmed.email}. Ammar will call you shortly
                beforehand to confirm the details.
              </p>

              <dl className="mx-auto mt-7 max-w-sm space-y-3 text-left">
                {[
                  ["Reference", confirmed.reference],
                  [
                    "When",
                    `${formatLongDate(new Date(`${confirmed.dateISO}T00:00:00`))} · ${slotLabel(confirmed.time)}`,
                  ],
                  [
                    "Format",
                    MEETING_MODES.find((m) => m.id === confirmed.mode)?.label ?? confirmed.mode,
                  ],
                  ["Name", confirmed.name],
                ].map(([k, v]) => (
                  <div
                    key={k}
                    className="flex flex-wrap justify-between gap-3 border-b border-line pb-3 text-sm"
                  >
                    <dt className="text-ink-faint">{k}</dt>
                    <dd className="text-right font-medium text-cream">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Button
                  href={waLink(
                    `Hello Ammar, I've booked a consultation (ref ${confirmed.reference}) on ${confirmed.dateISO} at ${slotLabel(confirmed.time)}.`,
                  )}
                  variant="outline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Confirm on WhatsApp
                </Button>
                <button
                  type="button"
                  onClick={reset}
                  className="rounded-full px-6 py-3 text-[0.7rem] uppercase tracking-[0.18em] text-ink-dim transition-colors hover:text-cream"
                >
                  Book another
                </button>
              </div>

              <p className="mt-8 border-t border-line pt-5 text-xs leading-relaxed text-ink-faint">
                Demonstration booking system — appointments are stored in this browser only and no
                email is actually sent. Connect a scheduler or backend before going live. Prefer to
                speak now? Call {site.phone}.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
