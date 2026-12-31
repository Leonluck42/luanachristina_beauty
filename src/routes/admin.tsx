import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { DAY_NAMES, dayLabel, reais } from "@/lib/messages";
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

function Agenda({ appointments, onSaved }: { appointments: AppointmentRow[]; onSaved: () => void }) {
  if (!appointments.length) return <p className="mt-8 text-mute">Nenhum horário nos últimos dias. Quando alguém marcar, aparece aqui.</p>;
  return (
    <ul className="mt-6 grid gap-3">
      {appointments.map((item) => (
        <AppointmentEditor key={item.id} item={item} onSaved={onSaved} />
      ))}
    </ul>
  );
}

function AppointmentEditor({ item, onSaved }: { item: AppointmentRow; onSaved: () => void }) {
  const [status, setStatus] = useState(item.status);
  const [startsAt, setStartsAt] = useState(item.startsAt);
  const [clientName, setClientName] = useState(item.clientName);
  const [clientPhone, setClientPhone] = useState(item.clientPhone);
  const [notes, setNotes] = useState(item.notes);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setMessage("");
    try {
      const result = await updateAppointment({ data: { token: getToken(), id: item.id, status, startsAt, clientName, clientPhone, notes } });
      if (!result.ok) setMessage(result.error);
      else onSaved();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Não salvou.");
    } finally {
      setBusy(false);
    }
  }

  const date = startsAt.slice(0, 10);
  const time = startsAt.slice(11, 16);

  return (
    <li className="rounded-3xl bg-foam p-4">
      <p className="font-semibold text-ink">
        {item.serviceName} · <span className="font-normal text-mute">{dayLabel(item.startsAt.slice(0, 10))}</span>
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <input type="date" value={date} onChange={(e) => setStartsAt(`${e.target.value}T${time}`)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <input type="time" value={time} onChange={(e) => setStartsAt(`${date}T${e.target.value}`)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <input value={clientName} onChange={(e) => setClientName(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <input value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-11 rounded-2xl border border-line bg-paper px-3">
          <option value="agendado">Agendado</option>
          <option value="confirmado">Confirmado</option>
          <option value="concluido">Concluído</option>
          <option value="cancelado">Cancelado</option>
        </select>
        <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observação" className="h-11 rounded-2xl border border-line bg-paper px-3" />
      </div>
      {message ? <p className="mt-2 text-sm text-wine">{message}</p> : null}
      <button type="button" disabled={busy} onClick={save} className="mt-3 h-11 rounded-full bg-wine px-5 font-semibold text-foam disabled:opacity-60">
        {busy ? "Salvando…" : "Salvar horário"}
      </button>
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
