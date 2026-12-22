import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, api, fmtDateTime, type Raffle } from '../api';
import RaffleDrum, { EXIT_MS, SPIN_MS } from '../components/RaffleDrum';

const winner = (r: Raffle) => r.numbers[r.numbers.length - 1];
const count = (r: Raffle) => r.lastTicket - r.firstTicket + 1;

/** Onglet « Tombola » : le nombre de tickets de caisse et le cadeau, puis un numéro tiré au hasard en plein écran. */
export default function RaffleAdmin() {
  const [raffles, setRaffles] = useState<Raffle[] | null>(null);
  const [prize, setPrize] = useState('');
  const [tickets, setTickets] = useState('100');
  const [first, setFirst] = useState('1');
  const [show, setShow] = useState<Raffle | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api.raffles().then(setRaffles).catch((e) => setError((e as ApiError).message)), []);
  useEffect(() => {
    load();
  }, [load]);

  async function run(action: () => Promise<Raffle>) {
    setBusy(true);
    setError(null);
    try {
      setShow(await action());
      load();
    } catch (e) {
      setShow(null);
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  function start(e: FormEvent) {
    e.preventDefault();
    run(() => api.createRaffle({ prize: prize.trim(), tickets: Number(tickets), firstTicket: Number(first) }));
  }

  function again(r: Raffle) {
    if (window.confirm(`Tirer un autre numéro pour « ${r.prize} » ? Les numéros déjà sortis ne peuvent plus gagner.`)) run(() => api.drawRaffle(r.id));
  }

  async function remove(r: Raffle) {
    if (!window.confirm(`Supprimer la tombola « ${r.prize} » de l’historique ?`)) return;
    try {
      await api.deleteRaffle(r.id);
      load();
    } catch (e) {
      setError((e as ApiError).message);
    }
  }

  const from = Number(first);
  const to = from + Number(tickets) - 1;

  return (
    <div className="raffle-admin">
      <h2>Tombola</h2>
      <p className="dash-note">
        Chaque ticket de caisse porte un numéro. Indiquez combien de tickets participent et le cadeau : un numéro est tiré au hasard, chaque
        ticket a la même chance.
      </p>
      {error && <p className="form-error">{error}</p>}

      <form className="raffle-form" onSubmit={start}>
        <label className="raffle-form__prize">
          Cadeau à gagner
          <input value={prize} onChange={(e) => setPrize(e.target.value)} maxLength={80} placeholder="Ex. : une semaine de cafés offerts" required />
        </label>
        <label>
          Nombre de tickets
          <input type="number" min={2} max={100000} value={tickets} onWheel={(e) => e.currentTarget.blur()} onChange={(e) => setTickets(e.target.value)} required />
        </label>
        <label>
          Premier numéro
          <input type="number" min={1} max={9999999} value={first} onWheel={(e) => e.currentTarget.blur()} onChange={(e) => setFirst(e.target.value)} required />
        </label>
        <button className="btn btn--accent" disabled={busy}>🎟️ Tirer au sort</button>
        {from >= 1 && to > from && <p className="dash-note">Le gagnant sera entre le n° {from} et le n° {to}.</p>}
      </form>

      <h3>Tirages précédents</h3>
      {raffles?.length === 0 && <p className="dash-note">Aucune tombola pour le moment.</p>}
      {!!raffles?.length && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Date</th><th>Cadeau</th><th>Tickets</th><th>N° gagnant</th><th /></tr></thead>
            <tbody>
              {raffles.map((r) => (
                <tr key={r.id}>
                  <td>{fmtDateTime(r.createdAt)}</td>
                  <td>{r.prize}</td>
                  <td>{r.firstTicket} à {r.lastTicket}</td>
                  <td>
                    <strong>{winner(r)}</strong>
                    {r.numbers.length > 1 && <small> (sortis avant : {r.numbers.slice(0, -1).join(', ')})</small>}
                  </td>
                  <td className="raffle-admin__actions">
                    {r.numbers.length < count(r) && (
                      <button className="btn btn--outline btn--sm" disabled={busy} onClick={() => again(r)}>Tirer un autre numéro</button>
                    )}
                    <button className="link" onClick={() => remove(r)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {show && (
        <RaffleShow
          key={`${show.id}-${show.numbers.length}`}
          raffle={show}
          busy={busy}
          onAgain={show.numbers.length < count(show) ? () => again(show) : undefined}
          onClose={() => setShow(null)}
        />
      )}
    </div>
  );
}

/** Tirage en plein écran : le boulier tourne, une boule sort, puis le numéro gagnant (déjà choisi par le serveur) s'affiche dessus. */
function RaffleShow({ raffle, busy, onAgain, onClose }: { raffle: Raffle; busy: boolean; onAgain?: () => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const win = winner(raffle);
  const [done, setDone] = useState(false);

  useEffect(() => {
    box.current?.focus();
    // Animations réduites demandées par l'appareil : pas de boulier, juste un court suspense
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setDone(true), still ? 1_000 : SPIN_MS + EXIT_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className={`raffle-show ${done ? 'raffle-show--done' : ''}`} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Tirage de la tombola"
      onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      {done && <div className="raffle-show__confetti" aria-hidden>{Array.from({ length: 40 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.18}s` }} />)}</div>}
      {done && <img src="/brand/logo.png" alt="Kidima Coffee House" />}
      <p className="raffle-show__title">{done ? '🎉 Le ticket gagnant est le' : 'Tirage au sort…'}</p>
      {done ? (
        <p className="raffle-show__ball"><span style={{ fontSize: `${Math.min(0.36, 0.92 / String(win).length)}em` }}>{win}</span></p>
      ) : (
        <RaffleDrum first={raffle.firstTicket} last={raffle.lastTicket} win={win} />
      )}
      <p className="raffle-show__prize">🎁 {raffle.prize}</p>
      <p className="sr-only" role="status">{done ? `Ticket gagnant : ${win}` : ''}</p>
      <div className="raffle-show__actions">
        {done && onAgain && <button className="btn btn--ghost btn--sm" disabled={busy} onClick={onAgain}>Tirer un autre numéro</button>}
        {done && <button className="btn btn--copper btn--sm" onClick={onClose}>Fermer</button>}
      </div>
      <button className="tv__fullscreen" onClick={() => box.current?.requestFullscreen?.().catch(() => {})} aria-label="Plein écran">⛶</button>
    </div>
  );
}
