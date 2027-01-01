import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { DAY_NAMES, dayLabel, durationLabel, reais, spNow } from "@/lib/messages";
import {
  adminChangePassword,
  adminLogin,
  adminLogout,
  adminSnapshot,
  saveService,
  saveStudio,
  updateAppointment,
  type AppointmentRow,
  type PublicService,
  type PublicStudio,
} from "@/lib/studio.functions";

export const Route = createFileRoute("/admin")({ component: AdminGate });

const KEY = "luana-admin";
let memory = "";
function getToken() {
  try { return localStorage.getItem(KEY) ?? memory; } catch { return memory; }
}
function setToken(token: string) {
  memory = token;
  try { if (token) localStorage.setItem(KEY, token); else localStorage.removeItem(KEY); } catch { /* sem armazenamento */ }
}

function AdminGate() {
  const [token, setState] = useState<string | null>(null);
  useEffect(() => setState(getToken()), []);
  const change = useCallback((next: string) => { setToken(next); setState(next); }, []);
  if (token === null) return <main className="mx-auto max-w-3xl px-5 py-16 text-mute">Abrindo a área…</main>;
  if (!token) return <PasswordScreen onEnter={change} />;
  return <Admin onExit={() => change("")} />;
}

function PasswordScreen({ onEnter }: { onEnter: (token: string) => void }) {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const result = await adminLogin({ data: { password } });
      if (result.ok) return onEnter(result.token);
      setMessage(result.error);
    } catch {
      setMessage("Não deu para entrar. Tente de novo.");
    }
    setBusy(false);
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <h1 className="font-display text-5xl text-ink">Área da Luana</h1>
      <form onSubmit={submit} className="mt-8 grid gap-3">
        <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Senha" aria-label="Senha" className="h-12 rounded-2xl border border-line bg-foam px-4" />
        {message ? <p className="text-sm text-wine">{message}</p> : null}
        <button type="submit" disabled={busy} className="h-12 rounded-full bg-wine font-semibold text-foam disabled:opacity-60">{busy ? "Entrando…" : "Entrar"}</button>
      </form>
      <Link to="/" className="mt-8 text-sm font-semibold text-wine">Voltar ao site</Link>
    </main>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      const result = await adminChangePassword({ data: { token: getToken(), current, next } });
      if (!result.ok) return setMessage(result.error);
      setCurrent("");
      setNext("");
      setMessage("Senha trocada.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Não salvou.");
    }
  }
  return (
    <form onSubmit={submit} className="mt-3 grid gap-2 rounded-3xl bg-foam p-4">
      <p className="text-sm font-semibold text-mute">Trocar senha</p>
      <input type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Senha atual" className="h-12 rounded-2xl border border-line bg-foam px-4" />
      <input type="password" required minLength={6} value={next} onChange={(e) => setNext(e.target.value)} placeholder="Senha nova (mínimo 6)" className="h-12 rounded-2xl border border-line bg-foam px-4" />
      {message ? <p className="text-sm text-ink">{message}</p> : null}
      <button type="submit" className="h-11 rounded-full bg-ink px-5 font-semibold text-foam">Trocar senha</button>
    </form>
  );
}

function Admin({ onExit }: { onExit: () => void }) {
  const [tab, setTab] = useState<"agenda" | "servicos" | "estudio">("agenda");
  const [studio, setStudio] = useState<PublicStudio | null>(null);
  const [services, setServices] = useState<PublicService[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    adminSnapshot({ data: { token: getToken() } })
      .then((snap) => {
        setStudio(snap.studio);
        setServices(snap.services);
        setAppointments(snap.appointments);
        setError("");
      })
      .catch((err: unknown) => {
        const reason = err instanceof Error ? err.message : "Sem acesso.";
        if (reason.includes("Sessão expirada")) onExit();
        else setError(reason);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-wine">Estúdio</p>
          <h1 className="font-display text-5xl text-ink">Agenda da Luana</h1>
        </div>
        <button type="button" className="h-11 px-3 font-semibold text-mute" onClick={() => { void adminLogout({ data: { token: getToken() } }).catch(() => {}); onExit(); }}>Sair</button>
      </div>
      <div className="mt-6 flex gap-2">
        {(
          [
            ["agenda", "Horários"],
            ["servicos", "Serviços"],
            ["estudio", "Estúdio"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`h-11 rounded-full px-4 font-semibold ${tab === id ? "bg-ink text-foam" : "bg-blush text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
      {error ? <p className="mt-6 text-wine">{error}</p> : null}
      {!studio && !error ? <div className="mt-6 h-40 animate-pulse rounded-3xl bg-blush" /> : null}
      {studio && tab === "agenda" ? <Agenda appointments={appointments} onSaved={load} /> : null}
      {studio && tab === "servicos" ? <Services services={services} onSaved={load} /> : null}
      {studio && tab === "estudio" ? <StudioForm studio={studio} onSaved={load} /> : null}
      {studio && tab === "estudio" ? <PasswordForm /> : null}
      <Link to="/" className="mt-10 inline-block text-sm font-semibold text-wine">
        Ver o site
      </Link>
    </main>
  );
}

const STATUS_META: Record<string, { label: string; className: string }> = {
  agendado: { label: "Agendado", className: "bg-blush text-ink" },
  confirmado: { label: "Confirmado", className: "bg-ink text-foam" },
  concluido: { label: "Concluído", className: "bg-paper text-mute border border-line" },
  cancelado: { label: "Cancelado", className: "bg-paper text-wine border border-line line-through" },
};

function shortDayLabel(isoDate: string) {
  const d = new Date(`${isoDate}T12:00:00-03:00`);
  return d.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "short",
    timeZone: "America/Sao_Paulo",
  }).replace(".", "");
}

function formatWaHref(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "");
  const full = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

function Agenda({ appointments, onSaved }: { appointments: AppointmentRow[]; onSaved: () => void }) {
  const today = spNow().date;
  const [selectedDay, setSelectedDay] = useState<string>("all");

  const groups = useMemo(() => {
    const map = new Map<string, AppointmentRow[]>();
    const sorted = [...appointments].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    for (const item of sorted) {
      const day = item.startsAt.slice(0, 10);
      const list = map.get(day);
      if (list) list.push(item);
      else map.set(day, [item]);
    }
    return Array.from(map.entries()).map(([date, items]) => ({
      date,
      items,
      activeCount: items.filter((item) => item.status !== "cancelado").length,
    }));
  }, [appointments]);

  // If the selected day no longer has appointments (e.g., after rescheduling), reset to "all".
  const activeDay = selectedDay === "all" || groups.some((g) => g.date === selectedDay) ? selectedDay : "all";
  const visibleGroups = activeDay === "all" ? groups : groups.filter((g) => g.date === activeDay);

  if (!appointments.length) {
    return <p className="mt-8 text-mute">Nenhum horário nos últimos dias. Quando alguém marcar, aparece aqui.</p>;
  }

  return (
    <div className="mt-6 space-y-6">
      {/* Barra de dias */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedDay("all")}
          className={`h-10 rounded-full px-4 text-sm font-semibold transition ${
            activeDay === "all" ? "bg-wine text-foam" : "border border-line bg-foam text-ink"
          }`}
        >
          Todos os dias ({groups.length})
        </button>
        {groups.map((group) => {
          const isToday = group.date === today;
          const isSelected = activeDay === group.date;
          return (
            <button
              key={group.date}
              type="button"
              onClick={() => setSelectedDay(group.date)}
              className={`h-10 rounded-full px-4 text-sm font-semibold tabular-nums transition ${
                isSelected ? "bg-wine text-foam" : "border border-line bg-foam text-ink"
              }`}
            >
              {isToday ? `Hoje · ${shortDayLabel(group.date)}` : shortDayLabel(group.date)}
              <span className={`ml-1.5 text-xs font-normal ${isSelected ? "text-foam/90" : "text-mute"}`}>
                ({group.activeCount})
              </span>
            </button>
          );
        })}
      </div>

      {/* Seções separadas por dia */}
      <div className="space-y-8">
        {visibleGroups.map((group) => {
          const isToday = group.date === today;
          const isPast = group.date < today;
          return (
            <section key={group.date} aria-label={dayLabel(group.date)} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-3xl capitalize leading-none text-ink">
                    {dayLabel(group.date)}
                  </h2>
                  {isToday ? (
                    <span className="rounded-full bg-wine px-2.5 py-0.5 text-xs font-semibold text-foam">
                      Hoje
                    </span>
                  ) : null}
                  {isPast ? (
                    <span className="rounded-full border border-line bg-foam px-2.5 py-0.5 text-xs font-semibold text-mute">
                      Anterior
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-3 text-sm text-mute">
                  <span className="tabular-nums">
                    {group.activeCount} {group.activeCount === 1 ? "horário" : "horários"}
                  </span>
                  {activeDay === "all" && groups.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedDay(group.date)}
                      className="text-xs font-semibold text-wine underline underline-offset-4"
                    >
                      Ver só este dia
                    </button>
                  ) : null}
                </div>
              </div>

              <ul className="grid gap-3">
                {group.items.map((item) => (
                  <AppointmentEditor key={item.id} item={item} onSaved={onSaved} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function AppointmentEditor({ item, onSaved }: { item: AppointmentRow; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(item.status);
  const [startsAt, setStartsAt] = useState(item.startsAt);
  const [clientName, setClientName] = useState(item.clientName);
  const [clientPhone, setClientPhone] = useState(item.clientPhone);
  const [notes, setNotes] = useState(item.notes);
  const [message, setMessage] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(nextStatus?: string) {
    const finalStatus = nextStatus ?? status;
    setBusy(true);
    setMessage("");
    setSavedNotice(false);
    try {
      const result = await updateAppointment({
        data: { token: getToken(), id: item.id, status: finalStatus, startsAt, clientName, clientPhone, notes },
      });
      if (!result.ok) setMessage(result.error);
      else {
        setStatus(finalStatus);
        setSavedNotice(true);
        setOpen(false);
        onSaved();
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Não salvou.");
    } finally {
      setBusy(false);
    }
  }

  const date = startsAt.slice(0, 10);
  const time = startsAt.slice(11, 16);
  const itemTime = item.startsAt.slice(11, 16);
  const itemDate = item.startsAt.slice(0, 10);
  const meta = STATUS_META[item.status] ?? { label: item.status, className: "bg-blush text-ink" };
  const waHref = formatWaHref(
    item.clientPhone,
    `Olá, ${item.clientName}! Sobre seu horário de ${item.serviceName} em ${dayLabel(itemDate)} às ${itemTime}:`,
  );

  return (
    <li className={`rounded-3xl bg-foam p-4 transition ${item.status === "cancelado" ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex shrink-0 flex-col items-center rounded-2xl bg-blush px-3 py-2">
            <span className="text-lg font-semibold leading-none tabular-nums text-ink">{itemTime}</span>
            <span className="mt-1 text-xs tabular-nums text-mute">{durationLabel(item.durationMin)}</span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-semibold text-ink">{item.clientName}</p>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}>
                {meta.label}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-mute">
              {item.serviceName} · <span className="tabular-nums">{item.clientPhone}</span>
            </p>
            {item.notes ? <p className="mt-1 text-sm text-ink">{item.notes}</p> : null}
            {savedNotice && !open ? <p className="mt-1 text-xs font-semibold text-wine">Salvo!</p> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {item.status === "agendado" ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void save("confirmado")}
              className="h-9 rounded-full bg-wine px-3.5 text-xs font-semibold text-foam disabled:opacity-60"
            >
              Confirmar
            </button>
          ) : null}
          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center rounded-full border border-line bg-paper px-3.5 text-xs font-semibold text-ink"
          >
            WhatsApp
          </a>
          <button
            type="button"
            onClick={() => { setOpen((prev) => !prev); setMessage(""); }}
            className="h-9 rounded-full border border-line bg-paper px-3.5 text-xs font-semibold text-ink"
          >
            {open ? "Fechar" : "Editar"}
          </button>
        </div>
      </div>

      {open ? (
        <div className="mt-4 border-t border-line pt-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-semibold text-mute">
              Dia
              <input type="date" value={date} onChange={(e) => setStartsAt(`${e.target.value}T${time}`)} className="mt-1 h-11 w-full rounded-2xl border border-line bg-paper px-3 text-sm font-normal text-ink" />
            </label>
            <label className="text-xs font-semibold text-mute">
              Horário
              <input type="time" value={time} onChange={(e) => setStartsAt(`${date}T${e.target.value}`)} className="mt-1 h-11 w-full rounded-2xl border border-line bg-paper px-3 text-sm font-normal text-ink" />
            </label>
            <label className="text-xs font-semibold text-mute">
              Cliente
              <input value={clientName} onChange={(e) => setClientName(e.target.value)} className="mt-1 h-11 w-full rounded-2xl border border-line bg-paper px-3 text-sm font-normal text-ink" />
            </label>
            <label className="text-xs font-semibold text-mute">
              WhatsApp
              <input value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} className="mt-1 h-11 w-full rounded-2xl border border-line bg-paper px-3 text-sm font-normal text-ink" />
            </label>
            <label className="text-xs font-semibold text-mute">
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 h-11 w-full rounded-2xl border border-line bg-paper px-3 text-sm font-normal text-ink">
                <option value="agendado">Agendado</option>
                <option value="confirmado">Confirmado</option>
                <option value="concluido">Concluído</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-mute">
              Observação
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observação" className="mt-1 h-11 w-full rounded-2xl border border-line bg-paper px-3 text-sm font-normal text-ink" />
            </label>
          </div>
          {message ? <p className="mt-2 text-sm text-wine">{message}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void save()} className="h-11 rounded-full bg-wine px-5 font-semibold text-foam disabled:opacity-60">
              {busy ? "Salvando…" : "Salvar horário"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-full border border-line bg-paper px-5 font-semibold text-ink">
              Cancelar edição
            </button>
          </div>
        </div>
      ) : message ? (
        <p className="mt-2 text-sm text-wine">{message}</p>
      ) : null}
    </li>
  );
}

function Services({ services, onSaved }: { services: PublicService[]; onSaved: () => void }) {
  return (
    <div className="mt-6 grid gap-3">
      {services.map((service) => (
        <ServiceEditor key={service.id} service={service} onSaved={onSaved} />
      ))}
      <ServiceEditor
        service={{ id: 0, name: "", description: "", priceCents: 0, durationMin: 60, active: true, sortOrder: 0 }}
        onSaved={onSaved}
        fresh
      />
    </div>
  );
}

function ServiceEditor({ service, onSaved, fresh }: { service: PublicService; onSaved: () => void; fresh?: boolean }) {
  const [name, setName] = useState(service.name);
  const [description, setDescription] = useState(service.description);
  const [price, setPrice] = useState(service.priceCents ? (service.priceCents / 100).toFixed(2).replace(".", ",") : "");
  const [durationMin, setDurationMin] = useState(String(service.durationMin));
  const [active, setActive] = useState(service.active);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      await saveService({
        data: { token: getToken(), id: service.id, name, description, priceReais: price, durationMin: Number(durationMin), active },
      });
      onSaved();
      if (fresh) {
        setName("");
        setDescription("");
        setPrice("");
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Não salvou.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-3xl bg-foam p-4">
      <p className="text-sm font-semibold text-mute">{fresh ? "Novo serviço" : reais(service.priceCents)}</p>
      <div className="mt-3 grid gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome" className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descrição" className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <div className="grid grid-cols-2 gap-2">
          <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Valor, ex. 180,00" className="h-11 rounded-2xl border border-line bg-paper px-3" />
          <input value={durationMin} onChange={(e) => setDurationMin(e.target.value)} inputMode="numeric" placeholder="Minutos" className="h-11 rounded-2xl border border-line bg-paper px-3" />
        </div>
        <label className="flex h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Disponível para agendar
        </label>
      </div>
      {message ? <p className="mt-2 text-sm text-wine">{message}</p> : null}
      <button type="button" disabled={busy} onClick={save} className="mt-2 h-11 rounded-full bg-ink px-5 font-semibold text-foam disabled:opacity-60">
        {busy ? "Salvando…" : fresh ? "Adicionar serviço" : "Salvar serviço"}
      </button>
    </div>
  );
}

function StudioForm({ studio, onSaved }: { studio: PublicStudio; onSaved: () => void }) {
  const [city, setCity] = useState(studio.city);
  const [bio, setBio] = useState(studio.bio);
  const [whatsapp, setWhatsapp] = useState(studio.whatsapp);
  const [instagram, setInstagram] = useState(studio.instagram);
  const [openTime, setOpenTime] = useState(studio.openTime);
  const [closeTime, setCloseTime] = useState(studio.closeTime);
  const [workDays, setWorkDays] = useState(studio.workDays);
  const [closures, setClosures] = useState(studio.closures.join(", "));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function toggleDay(day: number) {
    setWorkDays((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day].sort()));
  }

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      await saveStudio({ data: { token: getToken(), city, bio, whatsapp, instagram, openTime, closeTime, workDays, closures } });
      onSaved();
      setMessage("Agenda atualizada. O site já usa esses horários.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Não salvou.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 rounded-3xl bg-foam p-4">
      <div className="grid gap-2">
        <input value={city} onChange={(e) => setCity(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <input value={bio} onChange={(e) => setBio(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <input value={instagram} onChange={(e) => setInstagram(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <div className="grid grid-cols-2 gap-2">
          <input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
          <input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        </div>
        <div className="flex flex-wrap gap-2 py-2">
          {DAY_NAMES.map((label, index) => (
            <button key={label} type="button" onClick={() => toggleDay(index)} className={`h-11 rounded-full px-4 font-semibold ${workDays.includes(index) ? "bg-wine text-foam" : "bg-paper text-mute"}`}>
              {label}
            </button>
          ))}
        </div>
        <label className="text-sm font-semibold text-mute">
          Folgas (AAAA-MM-DD, separadas por vírgula)
          <input value={closures} onChange={(e) => setClosures(e.target.value)} className="mt-1 h-11 w-full rounded-2xl border border-line bg-paper px-3 font-normal text-ink" />
        </label>
      </div>
      {message ? <p className="mt-3 text-sm text-ink">{message}</p> : null}
      <button type="button" disabled={busy} onClick={save} className="mt-3 h-11 rounded-full bg-wine px-5 font-semibold text-foam disabled:opacity-60">
        {busy ? "Salvando…" : "Salvar estúdio"}
      </button>
    </div>
  );
}
