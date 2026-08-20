/**
 * Demo booking system.
 *
 * Deliberately frontend-only: appointments are held in localStorage so the flow
 * is fully clickable without a backend. Swapping in a real scheduler later means
 * replacing `getBookings` / `saveBooking` with API calls — the UI needs no change.
 */

export interface Slot {
  /** 24-hour "HH:MM", used as the stable identifier. */
  time: string;
  label: string;
}

export interface Booking {
  reference: string;
  dateISO: string;
  time: string;
  mode: MeetingMode;
  name: string;
  email: string;
  phone: string;
  note: string;
  createdAt: string;
}

export type MeetingMode = "in-person" | "video" | "phone";

export const MEETING_MODES: { id: MeetingMode; label: string; detail: string }[] = [
  { id: "in-person", label: "In person", detail: "At the property or my office" },
  { id: "video", label: "Video call", detail: "Zoom or Google Meet" },
  { id: "phone", label: "Phone call", detail: "A straightforward call" },
];

export const SLOTS: Slot[] = [
  { time: "10:00", label: "10:00 am" },
  { time: "11:30", label: "11:30 am" },
  { time: "14:00", label: "2:00 pm" },
  { time: "15:30", label: "3:30 pm" },
  { time: "17:00", label: "5:00 pm" },
];

const STORAGE_KEY = "ag-bookings";

export function toISODate(d: Date): string {
  // Local calendar date — avoids the UTC shift that toISOString() introduces.
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

/** The next `count` working days, starting tomorrow. Sundays are skipped. */
export function upcomingDays(count = 12, from = new Date()): Date[] {
  const days: Date[] = [];
  const cursor = new Date(from);
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() + 1);

  while (days.length < count) {
    if (cursor.getDay() !== 0) days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

/**
 * Stable pseudo-random "already taken" marker so the calendar looks like a real
 * diary rather than being wide open. Deterministic per date+time, so the server
 * and client always agree and the grid doesn't flicker between renders.
 */
export function isSlotHeld(dateISO: string, time: string): boolean {
  const key = `${dateISO}#${time}`;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 10 < 3;
}

export function makeReference(dateISO: string, time: string): string {
  const compact = dateISO.replace(/-/g, "").slice(4);
  return `AG-${compact}-${time.replace(":", "")}`;
}

export function getBookings(): Booking[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Booking[]) : [];
  } catch {
    return [];
  }
}

export function saveBooking(booking: Booking): void {
  const all = [...getBookings(), booking];
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

export function formatLongDate(d: Date): string {
  return d.toLocaleDateString("en-SG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function slotLabel(time: string): string {
  return SLOTS.find((s) => s.time === time)?.label ?? time;
}
