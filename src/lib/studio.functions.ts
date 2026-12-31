import { createServerFn } from "@tanstack/react-start";
import {
  bookingMessage,
  dayLabel,
  fromMin,
  overlaps,
  spNow,
  toMin,
  waLink,
  weekdayIndex,
} from "@/lib/messages";

export type PublicService = {
  id: number;
  name: string;
  description: string;
  priceCents: number;
  durationMin: number;
  active: boolean;
  sortOrder: number;
};

export type PublicStudio = {
  name: string;
  city: string;
  bio: string;
  whatsapp: string;
  instagram: string;
  openTime: string;
  closeTime: string;
  workDays: number[];
  closures: string[];
};

export type AppointmentRow = {
  id: number;
  serviceId: number;
  serviceName: string;
  durationMin: number;
  clientName: string;
  clientPhone: string;
  startsAt: string;
  notes: string;
  status: string;
};

type StudioRow = {
  name: string;
  city: string;
  bio: string;
  whatsapp: string;
  instagram: string;
  open_time: string;
  close_time: string;
  work_days: string;
  closures: string;
  owner_user_id: string | null;
};

type ServiceRow = {
  id: number;
  name: string;
  description: string;
  price_cents: number;
  duration_min: number;
  active: boolean;
  sort_order: number;
};

async function db() {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

function num(value: unknown) {
  return typeof value === "number" ? value : Number(value);
}

function flag(value: unknown) {
  return value === true || value === "t" || value === "true" || value === 1;
}

function parseDays(value: string) {
  return value
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
}

function parseClosures(value: string) {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => /^\d{4}-\d{2}-\d{2}$/.test(part));
}

function mapStudio(row: StudioRow): PublicStudio {
  return {
    name: row.name,
    city: row.city,
    bio: row.bio,
    whatsapp: row.whatsapp,
    instagram: row.instagram,
    openTime: row.open_time,
    closeTime: row.close_time,
    workDays: parseDays(row.work_days),
    closures: parseClosures(row.closures),
  };
}

function mapService(row: ServiceRow): PublicService {
  return {
    id: num(row.id),
    name: row.name,
    description: row.description,
    priceCents: num(row.price_cents),
    durationMin: num(row.duration_min),
    active: flag(row.active),
    sortOrder: num(row.sort_order),
  };
}

async function loadStudio() {
  const sql = await db();
  const rows = await sql<StudioRow>`select name, city, bio, whatsapp, instagram, open_time, close_time, work_days, closures, owner_user_id from studio where id = 1`;
  if (!rows[0]) throw new Error("Estúdio não encontrado");
  return rows[0];
}

const auth = () => import("@/lib/admin-auth.server");

function slotsFor(studio: PublicStudio, service: PublicService, date: string, taken: { startsAt: string; durationMin: number }[]) {
  if (!studio.workDays.includes(weekdayIndex(date))) return [];
  if (studio.closures.includes(date)) return [];
  const now = spNow();
  const open = toMin(studio.openTime);
  const close = toMin(studio.closeTime);
  const step = 30;
  const times: string[] = [];
  for (let m = open; m + service.durationMin <= close; m += step) {
    const time = fromMin(m);
    const startsAt = `${date}T${time}`;
    if (date === now.date && time <= now.time) continue;
    if (date < now.date) continue;
    const clash = taken.some((item) => overlaps(startsAt, service.durationMin, item.startsAt, item.durationMin));
    if (!clash) times.push(time);
  }
  return times;
}

export const getCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await db();
  const studio = mapStudio(await loadStudio());
  const services = (
    await sql<ServiceRow>`select id, name, description, price_cents, duration_min, active, sort_order from services order by sort_order, id`
  ).map(mapService);
  return { studio, services: services.filter((service) => service.active) };
});

export const listSlots = createServerFn({ method: "GET" })
  .validator((input: { date: string; serviceId: number }) => {
    if (!input || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Data inválida");
    const serviceId = num(input.serviceId);
    if (!Number.isInteger(serviceId) || serviceId <= 0) throw new Error("Serviço inválido");
    return { date: input.date, serviceId };
  })
  .handler(async ({ data }) => {
    const sql = await db();
    const studio = mapStudio(await loadStudio());
    const rows = await sql<ServiceRow>`select id, name, description, price_cents, duration_min, active, sort_order from services where id = ${data.serviceId}`;
    const service = rows[0] ? mapService(rows[0]) : null;
    if (!service || !service.active) return [] as string[];
    const taken = await sql<{ starts_at: string; duration_min: number }>`
      select a.starts_at, s.duration_min
      from appointments a
      join services s on s.id = a.service_id
      where a.status <> 'cancelado' and a.starts_at like ${`${data.date}%`}
    `;
    return slotsFor(
      studio,
      service,
      data.date,
      taken.map((row) => ({ startsAt: row.starts_at, durationMin: num(row.duration_min) })),
    );
  });

export const bookAppointment = createServerFn({ method: "POST" })
  .validator((input: { serviceId: number; startsAt: string; clientName: string; clientPhone: string; notes: string }) => {
    const serviceId = num(input?.serviceId);
    const startsAt = String(input?.startsAt ?? "");
    const clientName = String(input?.clientName ?? "").trim().slice(0, 80);
    const clientPhone = String(input?.clientPhone ?? "").replace(/\D/g, "");
    const notes = String(input?.notes ?? "").trim().slice(0, 280);
    if (!Number.isInteger(serviceId) || serviceId <= 0) throw new Error("Escolha um serviço");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startsAt)) throw new Error("Horário inválido");
    if (clientName.length < 2) throw new Error("Diga seu nome");
    if (clientPhone.length < 10 || clientPhone.length > 13) throw new Error("Telefone inválido");
    return { serviceId, startsAt, clientName, clientPhone, notes };
  })
  .handler(async ({ data }) => {
    const sql = await db();
    const studioRow = await loadStudio();
    const studio = mapStudio(studioRow);
    const rows = await sql<ServiceRow>`select id, name, description, price_cents, duration_min, active, sort_order from services where id = ${data.serviceId}`;
    const service = rows[0] ? mapService(rows[0]) : null;
    if (!service || !service.active) return { ok: false as const, error: "Esse serviço não está disponível." };
    const date = data.startsAt.slice(0, 10);
    const time = data.startsAt.slice(11);
    const openTimes = slotsFor(studio, service, date, []);
    if (!openTimes.includes(time)) return { ok: false as const, error: "Esse horário está fora da agenda." };
    const taken = await sql<{ id: number; starts_at: string; duration_min: number }>`
      select a.id, a.starts_at, s.duration_min
      from appointments a
      join services s on s.id = a.service_id
      where a.status <> 'cancelado'
    `;
    const clash = taken.some((row) => overlaps(data.startsAt, service.durationMin, row.starts_at, num(row.duration_min)));
    if (clash) return { ok: false as const, error: "Esse horário acabou de ser ocupado. Escolha outro." };
    const inserted = await sql<{ id: number }>`
      insert into appointments (service_id, client_name, client_phone, starts_at, notes, status)
      values (${data.serviceId}, ${data.clientName}, ${data.clientPhone}, ${data.startsAt}, ${data.notes}, 'agendado')
      returning id
    `;
    const id = inserted[0] ? num(inserted[0].id) : 0;
    const day = dayLabel(date);
    const url = waLink(
      studio.whatsapp,
      bookingMessage({
        service: service.name,
        day,
        time,
        name: data.clientName,
        phone: data.clientPhone,
        notes: data.notes,
      }),
    );
    return { ok: true as const, id, whatsappUrl: url, day, time, service: service.name };
  });

export const adminSnapshot = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: String(input?.token ?? "") }))
  .handler(async ({ data }) => {
    await (await auth()).requireAdmin(data.token);
    const sql = await db();
    const studio = mapStudio(await loadStudio());
    const services = (
      await sql<ServiceRow>`select id, name, description, price_cents, duration_min, active, sort_order from services order by sort_order, id`
    ).map(mapService);
    const now = spNow();
    const cutoff = shiftDate(now.date, -21);
    const appointments = (
      await sql<{
        id: number;
        service_id: number;
        service_name: string;
        duration_min: number;
        client_name: string;
        client_phone: string;
        starts_at: string;
        notes: string;
        status: string;
      }>`
        select a.id, a.service_id, s.name as service_name, s.duration_min, a.client_name, a.client_phone, a.starts_at, a.notes, a.status
        from appointments a
        join services s on s.id = a.service_id
        where a.starts_at >= ${cutoff}
        order by a.starts_at
      `
    ).map((row) => ({
      id: num(row.id),
      serviceId: num(row.service_id),
      serviceName: row.service_name,
      durationMin: num(row.duration_min),
      clientName: row.client_name,
      clientPhone: row.client_phone,
      startsAt: row.starts_at,
      notes: row.notes,
      status: row.status,
    }));
    return { studio, services, appointments };
  });

function shiftDate(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00-03:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const STATUSES = ["agendado", "confirmado", "cancelado", "concluido"] as const;

export const updateAppointment = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: number; status: string; startsAt: string; clientName: string; clientPhone: string; notes: string }) => {
    const id = num(input?.id);
    const status = String(input?.status ?? "");
    const startsAt = String(input?.startsAt ?? "");
    const clientName = String(input?.clientName ?? "").trim().slice(0, 80);
    const clientPhone = String(input?.clientPhone ?? "").replace(/\D/g, "");
    const notes = String(input?.notes ?? "").trim().slice(0, 280);
    if (!Number.isInteger(id) || id <= 0) throw new Error("Horário inválido");
    if (!STATUSES.includes(status as (typeof STATUSES)[number])) throw new Error("Status inválido");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(startsAt)) throw new Error("Data inválida");
    if (clientName.length < 2) throw new Error("Nome inválido");
    if (clientPhone.length < 10) throw new Error("Telefone inválido");
    return { token: String(input?.token ?? ""), id, status, startsAt, clientName, clientPhone, notes };
  })
  .handler(async ({ data }) => {
    await (await auth()).requireAdmin(data.token);
    const sql = await db();
    if (data.status !== "cancelado") {
      const current = await sql<{ duration_min: number }>`
        select s.duration_min from appointments a join services s on s.id = a.service_id where a.id = ${data.id}
      `;
      const duration = current[0] ? num(current[0].duration_min) : 0;
      const taken = await sql<{ id: number; starts_at: string; duration_min: number }>`
        select a.id, a.starts_at, s.duration_min
        from appointments a join services s on s.id = a.service_id
        where a.status <> 'cancelado' and a.id <> ${data.id}
      `;
      const clash = taken.some((row) => overlaps(data.startsAt, duration, row.starts_at, num(row.duration_min)));
      if (clash) return { ok: false as const, error: "Esse horário cruza com outro atendimento." };
    }
    await sql`
      update appointments
      set status = ${data.status}, starts_at = ${data.startsAt}, client_name = ${data.clientName}, client_phone = ${data.clientPhone}, notes = ${data.notes}
      where id = ${data.id}
    `;
    return { ok: true as const };
  });

export const saveService = createServerFn({ method: "POST" })
  .validator((input: { token: string; id: number; name: string; description: string; priceReais: string; durationMin: number; active: boolean }) => {
    const id = num(input?.id);
    const name = String(input?.name ?? "").trim().slice(0, 60);
    const description = String(input?.description ?? "").trim().slice(0, 220);
    const raw = String(input?.priceReais ?? "").trim();
    const price = raw.includes(",") ? Number(raw.replace(/\./g, "").replace(",", ".")) : Number(raw);
    const durationMin = num(input?.durationMin);
    if (!name) throw new Error("Dê um nome ao serviço");
    if (!Number.isFinite(price) || price < 0) throw new Error("Valor inválido");
    if (!Number.isInteger(durationMin) || durationMin < 15 || durationMin > 480) throw new Error("Duração entre 15 e 480 minutos");
    return {
      token: String(input?.token ?? ""), 
      id: Number.isInteger(id) ? id : 0,
      name,
      description: description || "Atendimento no estúdio.",
      priceCents: Math.round(price * 100),
      durationMin,
      active: Boolean(input?.active),
    };
  })
  .handler(async ({ data }) => {
    await (await auth()).requireAdmin(data.token);
    const sql = await db();
    if (data.id > 0) {
      await sql`
        update services
        set name = ${data.name}, description = ${data.description}, price_cents = ${data.priceCents}, duration_min = ${data.durationMin}, active = ${data.active}
        where id = ${data.id}
      `;
    } else {
      const order = await sql<{ n: number }>`select coalesce(max(sort_order), 0) + 1 as n from services`;
      await sql`
        insert into services (name, description, price_cents, duration_min, active, sort_order)
        values (${data.name}, ${data.description}, ${data.priceCents}, ${data.durationMin}, ${data.active}, ${num(order[0]?.n)})
      `;
    }
    return { ok: true as const };
  });

export const saveStudio = createServerFn({ method: "POST" })
  .validator((input: {
    token: string;
    city: string;
    bio: string;
    whatsapp: string;
    instagram: string;
    openTime: string;
    closeTime: string;
    workDays: number[];
    closures: string;
  }) => {
    const whatsapp = String(input?.whatsapp ?? "").replace(/\D/g, "");
    const openTime = String(input?.openTime ?? "");
    const closeTime = String(input?.closeTime ?? "");
    const workDays = Array.isArray(input?.workDays) ? input.workDays.map(num).filter((n) => n >= 0 && n <= 6) : [];
    if (whatsapp.length < 12 || whatsapp.length > 15) throw new Error("WhatsApp com DDI, ex.: 5542998606742");
    if (!/^\d{2}:\d{2}$/.test(openTime) || !/^\d{2}:\d{2}$/.test(closeTime)) throw new Error("Horário inválido");
    if (toMin(closeTime) <= toMin(openTime)) throw new Error("O fechamento precisa ser depois da abertura");
    if (!workDays.length) throw new Error("Marque pelo menos um dia de atendimento");
    const closures = String(input?.closures ?? "")
      .split(/[,\s]+/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (closures.some((part) => !/^\d{4}-\d{2}-\d{2}$/.test(part))) throw new Error("Folgas no formato AAAA-MM-DD, separadas por vírgula");
    return {
      token: String(input?.token ?? ""), 
      city: String(input?.city ?? "").trim().slice(0, 80) || "União da Vitória – PR",
      bio: String(input?.bio ?? "").trim().slice(0, 220) || "Maquiagem, cílios e sobrancelhas.",
      whatsapp,
      instagram: String(input?.instagram ?? "").trim().slice(0, 160) || "https://www.instagram.com/luanachristina_beauty",
      openTime,
      closeTime,
      workDays,
      closures: closures.join(","),
    };
  })
  .handler(async ({ data }) => {
    await (await auth()).requireAdmin(data.token);
    const sql = await db();
    await sql`
      update studio set
        city = ${data.city},
        bio = ${data.bio},
        whatsapp = ${data.whatsapp},
        instagram = ${data.instagram},
        open_time = ${data.openTime},
        close_time = ${data.closeTime},
        work_days = ${data.workDays.join(",")},
        closures = ${data.closures}
      where id = 1
    `;
    return { ok: true as const };
  });

const text = (value: unknown) => String(value ?? "").slice(0, 100);

export const adminLogin = createServerFn({ method: "POST" })
  .validator((input: { password: string }) => ({ password: text(input?.password) }))
  .handler(async ({ data }) => (await auth()).login(data.password));

export const adminLogout = createServerFn({ method: "POST" })
  .validator((input: { token: string }) => ({ token: text(input?.token) }))
  .handler(async ({ data }) => (await auth()).logout(data.token));

export const adminChangePassword = createServerFn({ method: "POST" })
  .validator((input: { token: string; current: string; next: string }) => {
    const next = text(input?.next);
    if (next.length < 6) throw new Error("A senha nova precisa de pelo menos 6 caracteres");
    return { token: text(input?.token), current: text(input?.current), next };
  })
  .handler(async ({ data }) => (await auth()).changePassword(data.token, data.current, data.next));
