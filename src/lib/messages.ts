export function waLink(number: string, text: string) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export function bookingMessage(input: {
  service: string;
  day: string;
  time: string;
  name: string;
  phone: string;
  notes: string;
}) {
  const lines = [
    "Novo horário — Luana Christina Beauty",
    `Serviço: ${input.service}`,
    `Dia: ${input.day}`,
    `Horário: ${input.time}`,
    `Cliente: ${input.name}`,
    `Telefone: ${input.phone}`,
  ];
  if (input.notes) lines.push(`Obs.: ${input.notes}`);
  return lines.join("\n");
}

export const CANCEL_TEXT =
  "Olá, Luana! Preciso cancelar ou remarcar um horário.";

export function reais(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function durationLabel(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}h${String(m).padStart(2, "0")}`;
  if (h) return `${h}h`;
  return `${m} min`;
}

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function dayLabel(isoDate: string) {
  const d = new Date(`${isoDate}T12:00:00-03:00`);
  const long = d.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    timeZone: "America/Sao_Paulo",
  });
  const weekday = WEEKDAYS[d.getUTCDay()] ?? "";
  return `${weekday}, ${long}`;
}

export function spNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  let hour = get("hour");
  if (hour === "24") hour = "00";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${hour.padStart(2, "0")}:${get("minute").padStart(2, "0")}`,
  };
}

export function weekdayIndex(isoDate: string) {
  return new Date(`${isoDate}T12:00:00-03:00`).getUTCDay();
}

export function toMin(hhmm: string) {
  const [h, m] = hhmm.split(":").map((n) => Number(n));
  return h * 60 + m;
}

export function fromMin(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function overlaps(aStart: string, aDur: number, bStart: string, bDur: number) {
  const a0 = Date.parse(aStart.length === 16 ? `${aStart}:00-03:00` : aStart);
  const b0 = Date.parse(bStart.length === 16 ? `${bStart}:00-03:00` : bStart);
  return a0 < b0 + bDur * 60000 && b0 < a0 + aDur * 60000;
}

export const DAY_NAMES = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
