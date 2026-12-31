import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { EyeMark, LookPanel } from "@/components/look";
import { CANCEL_TEXT, DAY_NAMES, dayLabel, durationLabel, reais, spNow, waLink, weekdayIndex } from "@/lib/messages";
import { bookAppointment, getCatalog, listSlots, type PublicService, type PublicStudio } from "@/lib/studio.functions";

export const Route = createFileRoute("/")({ component: Home });

const LOOK: Record<string, "cilios" | "maquiagem" | "sobrancelhas"> = {
  Cílios: "cilios",
  Maquiagem: "maquiagem",
  Sobrancelhas: "sobrancelhas",
};

function Home() {
  const [studio, setStudio] = useState<PublicStudio | null>(null);
  const [services, setServices] = useState<PublicService[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    getCatalog()
      .then((catalog) => {
        setStudio(catalog.studio);
        setServices(catalog.services);
      })
      .catch(() => setError("Não consegui abrir a agenda. Atualize a página."));
  }, []);

  const cancelHref = studio ? waLink(studio.whatsapp, CANCEL_TEXT) : "https://wa.me/5542998606742";

  return (
    <main>
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5">
        <a href="#topo" className="font-display text-2xl leading-none text-ink">
          Luana
        </a>
        <nav className="flex items-center gap-4 text-sm font-semibold">
          <a href="#agenda" className="text-ink">
            Agendar
          </a>
          <a href={cancelHref} target="_blank" rel="noreferrer" className="text-mute">
            Cancelar
          </a>
          <Link to="/admin" className="text-wine">
            Área da Luana
          </Link>
        </nav>
      </header>

      <section id="topo" className="mx-auto max-w-5xl px-5 pb-12 pt-6">
        <EyeMark className="mb-6 h-14 w-44 text-ink" />
        <p className="text-sm font-semibold tracking-wide text-wine">União da Vitória – PR</p>
        <h1 className="mt-3 max-w-xl font-display text-6xl leading-none text-ink md:text-8xl">
          Luana Christina Beauty
        </h1>
        <p className="mt-6 max-w-md text-lg text-ink">
          {studio?.bio ?? "Maquiagem, cílios e sobrancelhas para realçar o que já é seu."}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#agenda" className="inline-flex h-12 items-center rounded-full bg-wine px-6 font-semibold text-foam">
            Agendar horário
          </a>
          <a
            href={cancelHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center rounded-full border border-line bg-foam px-6 font-semibold text-ink"
          >
            Cancelar no WhatsApp
          </a>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-5 pb-14 md:grid-cols-3">
        {(services.length ? services : PLACEHOLDERS).map((service) => (
          <article key={service.name} className="overflow-hidden rounded-3xl bg-foam">
            <div className="h-40 bg-blush">
              <LookPanel kind={LOOK[service.name] ?? "maquiagem"} />
            </div>
            <div className="p-5">
              <h2 className="font-display text-3xl text-ink">{service.name}</h2>
              <p className="mt-2 text-sm text-mute">{service.description}</p>
              <p className="mt-4 font-semibold tabular-nums text-ink">
                {reais(service.priceCents)}
                <span className="ml-2 font-normal text-mute">{durationLabel(service.durationMin)}</span>
              </p>
            </div>
          </article>
        ))}
      </section>

      <section id="agenda" className="bg-blush">
        <div className="mx-auto max-w-5xl px-5 py-14">
          <h2 className="font-display text-5xl text-ink">Agenda</h2>
          <p className="mt-3 max-w-lg text-ink">
            Escolha o serviço, o dia e o horário. Depois de marcar, envie o aviso para a Luana pelo WhatsApp.
          </p>
          {error ? <p className="mt-6 text-wine">{error}</p> : null}
          {studio ? <Booking studio={studio} services={services} /> : <div className="mt-8 h-64 animate-pulse rounded-3xl bg-foam" />}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-14">
        <h2 className="font-display text-4xl text-ink">No Instagram</h2>
        <p className="mt-3 max-w-lg text-mute">
          Veja os trabalhos e as novidades no Instagram da Luana.
        </p>
        <a
          href="https://www.instagram.com/luanachristina_beauty"
          target="_blank"
          rel="noreferrer"
          className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 font-semibold text-foam"
        >
          @luanachristina_beauty
        </a>
      </section>

      <footer className="border-t border-line px-5 py-8 text-center text-sm text-mute">
        Luana Christina Beauty · União da Vitória
      </footer>
    </main>
  );
}

const PLACEHOLDERS: PublicService[] = [
  { id: 0, name: "Maquiagem", description: "Festas, ensaios e eventos.", priceCents: 18000, durationMin: 90, active: true, sortOrder: 1 },
  { id: 0, name: "Cílios", description: "Um olhar mais marcado.", priceCents: 22000, durationMin: 120, active: true, sortOrder: 2 },
  { id: 0, name: "Sobrancelhas", description: "Desenho no formato do seu rosto.", priceCents: 7000, durationMin: 45, active: true, sortOrder: 3 },
];

function Booking({ studio, services }: { studio: PublicStudio; services: PublicService[] }) {
  const today = spNow().date;
  const [serviceId, setServiceId] = useState(services[0]?.id ?? 0);
  const [cursor, setCursor] = useState(() => today.slice(0, 7));
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [doneUrl, setDoneUrl] = useState("");

  useEffect(() => {
    if (!date || !serviceId) return;
    setLoadingSlots(true);
    setTime("");
    listSlots({ data: { date, serviceId } })
      .then((next) => setSlots(next))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [date, serviceId]);

  const days = useMemo(() => monthDays(cursor), [cursor]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!serviceId || !date || !time) {
      setMessage("Escolha serviço, dia e horário.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await bookAppointment({
        data: { serviceId, startsAt: `${date}T${time}`, clientName: name, clientPhone: phone, notes },
      });
      if (!result.ok) {
        setMessage(result.error);
        setBusy(false);
        return;
      }
      setDoneUrl(result.whatsappUrl);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Não deu para reservar.");
      setBusy(false);
    }
  }

  if (doneUrl) {
    return (
      <div className="mt-8 rounded-3xl bg-foam p-6 md:p-8">
        <h3 className="font-display text-4xl text-ink">Falta um passo</h3>
        <p className="mt-3 max-w-md text-ink">
          Seu horário foi guardado. Agora toque no botão e envie a mensagem para avisar a Luana.
        </p>
        <a href={doneUrl} target="_blank" rel="noreferrer" className="mt-6 inline-flex h-12 items-center rounded-full bg-wine px-6 font-semibold text-foam">
          Enviar aviso no WhatsApp
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 grid gap-6 lg:grid-cols-2">
      <div className="rounded-3xl bg-foam p-5">
        <p className="text-sm font-semibold text-mute">Serviço</p>
        <div className="mt-3 grid gap-2">
          {services.map((service) => (
            <button
              key={service.id}
              type="button"
              onClick={() => setServiceId(service.id)}
              className={`flex items-center justify-between rounded-2xl px-4 py-3 text-left ${serviceId === service.id ? "bg-ink text-foam" : "bg-paper text-ink"}`}
            >
              <span className="font-semibold">{service.name}</span>
              <span className="text-sm tabular-nums">
                {reais(service.priceCents)} · {durationLabel(service.durationMin)}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-6 flex items-center justify-between">
          <button type="button" className="h-11 px-3 font-semibold" onClick={() => setCursor(shiftMonth(cursor, -1))}>
            Mês anterior
          </button>
          <p className="font-display text-2xl capitalize">{monthTitle(cursor)}</p>
          <button type="button" className="h-11 px-3 font-semibold" onClick={() => setCursor(shiftMonth(cursor, 1))}>
            Próximo
          </button>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-mute">
          {DAY_NAMES.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {days.map((day, index) => {
            if (!day) return <span key={`e-${index}`} />;
            const closed = !studio.workDays.includes(weekdayIndex(day)) || studio.closures.includes(day) || day < today;
            const selected = day === date;
            return (
              <button
                key={day}
                type="button"
                disabled={closed}
                onClick={() => setDate(day)}
                className={`h-11 rounded-full text-sm tabular-nums ${selected ? "bg-wine text-foam" : closed ? "text-line" : "bg-paper text-ink"}`}
              >
                {Number(day.slice(8))}
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-3xl bg-foam p-5">
        <p className="text-sm font-semibold text-mute">{date ? dayLabel(date) : "Escolha um dia"}</p>
        <div className="mt-3 flex min-h-24 flex-wrap gap-2">
          {loadingSlots ? <p className="text-mute">Olhando os horários…</p> : null}
          {!loadingSlots && date && slots.length === 0 ? <p className="text-mute">Sem horário livre nesse dia.</p> : null}
          {slots.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setTime(slot)}
              className={`h-11 rounded-full px-4 tabular-nums ${time === slot ? "bg-wine text-foam" : "bg-paper text-ink"}`}
            >
              {slot}
            </button>
          ))}
        </div>
        <label className="mt-6 block text-sm font-semibold text-mute">
          Seu nome
          <input value={name} onChange={(e) => setName(e.target.value)} required className="mt-1 h-12 w-full rounded-2xl border border-line bg-paper px-4 text-base font-normal text-ink outline-none" />
        </label>
        <label className="mt-4 block text-sm font-semibold text-mute">
          WhatsApp
          <input value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="tel" placeholder="42999999999" className="mt-1 h-12 w-full rounded-2xl border border-line bg-paper px-4 text-base font-normal text-ink outline-none" />
        </label>
        <label className="mt-4 block text-sm font-semibold text-mute">
          Observação
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 h-12 w-full rounded-2xl border border-line bg-paper px-4 text-base font-normal text-ink outline-none" />
        </label>
        {message ? <p className="mt-4 text-sm text-wine">{message}</p> : null}
        <button type="submit" disabled={busy} className="mt-6 h-12 w-full rounded-full bg-wine font-semibold text-foam disabled:opacity-60">
          {busy ? "Reservando…" : "Marcar horário"}
        </button>
        <p className="mt-3 text-sm text-mute">
          Atendimento {studio.openTime}–{studio.closeTime}. Para desmarcar, use o WhatsApp.
        </p>
      </div>
    </form>
  );
}

function monthDays(cursor: string) {
  const [year, month] = cursor.split("-").map(Number);
  const first = new Date(`${cursor}-01T12:00:00-03:00`);
  const start = first.getUTCDay();
  const count = new Date(year, month, 0).getDate();
  const cells: Array<string | null> = Array.from({ length: start }, () => null);
  for (let day = 1; day <= count; day += 1) {
    cells.push(`${cursor}-${String(day).padStart(2, "0")}`);
  }
  return cells;
}

function monthTitle(cursor: string) {
  return new Date(`${cursor}-01T12:00:00-03:00`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

function shiftMonth(cursor: string, delta: number) {
  const [year, month] = cursor.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
