import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, type StampLog } from '../api';

/** Le jour en cours se met à jour tout seul. */
const REFRESH_MS = 30_000;

/** Date au format AAAA-MM-JJ, heure du Maroc. */
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Casablanca' });
const shift = (day: string, days: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const longDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const time = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Casablanca' });
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** Onglet « Tampons » : tous les tampons posés dans la journée, client par client. */
export default function StampsAdmin() {
  const [day, setDay] = useState(today);
  const [log, setLog] = useState<StampLog | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isCurrent: () => boolean) => {
    try {
      const l = await api.stampLog(day);
      if (!isCurrent()) return;
      setLog(l);
      setError(null);
    } catch (e) {
      if (isCurrent()) setError((e as ApiError).message);
    }
  }, [day]);

  useEffect(() => {
    let current = true;
    const isCurrent = () => current;
    setLog(null);
    load(isCurrent);
    const t = day === today() ? setInterval(() => load(isCurrent), REFRESH_MS) : undefined;
    return () => {
      current = false;
      clearInterval(t);
    };
  }, [day, load]);

  const isToday = day === today();

  return (
    <div>
      <h2>Tampons du jour</h2>
      <p className="dash-note">
        Tous les tampons posés au comptoir et les boissons offertes servies, du plus récent au plus ancien.
        {isToday && ' La liste se met à jour toute seule.'}
      </p>
      <div className="stamp-day">
        <button className="btn btn--outline btn--sm" onClick={() => setDay(shift(day, -1))} aria-label="Jour précédent">◀</button>
        <input type="date" aria-label="Jour" value={day} max={today()} onChange={(e) => e.target.value && setDay(e.target.value)} />
        <button className="btn btn--outline btn--sm" disabled={isToday} onClick={() => setDay(shift(day, 1))} aria-label="Jour suivant">▶</button>
        {!isToday && <button className="btn btn--outline btn--sm" onClick={() => setDay(today())}>Aujourd’hui</button>}
        <strong>{longDay(day)}</strong>
      </div>
      {error && <p className="form-error">{error}</p>}

      {log && (
        <>
          <div className="kpis kpis--3">
            <div className="kpi"><strong>{log.stamps}</strong><span>tampons posés</span></div>
            <div className="kpi"><strong>{log.customers}</strong><span>clients venus avec leur carte</span></div>
            <div className="kpi"><strong>{log.rewards}</strong><span>boissons offertes servies</span></div>
          </div>
          {log.entries.length === 0 ? <p className="dash-note" style={{ marginTop: 18 }}>Aucun tampon ce jour-là.</p> : (
            <div className="table-wrap" style={{ marginTop: 18 }}>
              <table className="table">
                <thead>
                  <tr><th>Heure</th><th>Client</th><th>Téléphone</th><th>Opération</th><th>Carte après</th><th>Barista</th><th>État</th></tr>
                </thead>
                <tbody>
                  {log.entries.map((e) => (
                    <tr key={e.id} className={e.cancelled ? 'stamp-log__cancelled' : ''}>
                      <td>{time(e.at)}</td>
                      <td>{e.firstName || '—'}</td>
                      <td>{e.phone}</td>
                      <td>{e.reward ? '🎁 Boisson offerte' : `☕ + ${plural(e.stamps, 'tampon')}`}</td>
                      <td>{e.cardAfter} / {log.goal}{e.completed && ' · 🎉 carte complétée'}</td>
                      <td>{e.staff}{e.shop && <><br /><small>{e.shop}</small></>}</td>
                      <td>{e.cancelled ? <span className="badge badge--expired">Annulé</span> : <span className="badge badge--active">Validé</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
