import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ApiError, api, type WeeklyAd, type WeeklyAdInput } from '../api';
import { shrink } from '../images';

const STATUS: Record<WeeklyAd['status'], { label: string; css: string }> = {
  CURRENT: { label: 'Affichée en ce moment', css: 'badge--active' },
  SCHEDULED: { label: 'Programmée', css: 'badge--none' },
  ENDED: { label: 'Terminée', css: 'badge--expired' },
  PAUSED: { label: 'En pause', css: 'badge--expired' },
  NO_IMAGE: { label: 'Sans affiche', css: 'badge--expired' },
};

/** Date au format AAAA-MM-JJ, heure du Maroc. */
const iso = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Africa/Casablanca' });
const day = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

/** Semaine qui suit la dernière programmée (lundi → dimanche) ; à défaut, la semaine en cours. */
function nextWeek(ads: WeeklyAd[]): { startsOn: string; endsOn: string } {
  const today = new Date(`${iso(new Date())}T12:00:00`);
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const last = ads.map((a) => a.endsOn).sort().pop();
  const start = last && new Date(`${last}T12:00:00`) >= monday ? new Date(`${last}T12:00:00`) : null;
  if (start) start.setDate(start.getDate() + 1);
  const from = start ?? monday;
  const to = new Date(from);
  to.setDate(from.getDate() + 6);
  return { startsOn: iso(from), endsOn: iso(to) };
}

const MAX_PHOTOS = 8;
/** Photo du formulaire : déjà enregistrée (id) ou nouvelle (data) ; url : pour l'aperçu. */
type Photo = { id?: number; data?: string; url: string };
type Editing = { id?: number; form: Omit<WeeklyAdInput, 'photos'>; photos: Photo[] };

/** Onglet « Pub de la semaine » : une ou plusieurs photos par produit, affichées sur la page /promo. */
export default function WeeklyAdsAdmin() {
  const [ads, setAds] = useState<WeeklyAd[] | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const load = useCallback(() => api.weeklyAds().then(setAds).catch((e) => setError((e as ApiError).message)), []);
  useEffect(() => {
    load();
  }, [load]);

  function startNew() {
    setError(null);
    setSaved(null);
    setEditing({ form: { title: '', description: '', active: true, ...nextWeek(ads ?? []) }, photos: [] });
  }

  async function remove(a: WeeklyAd) {
    if (!window.confirm(`Supprimer la pub « ${a.title} » ?`)) return;
    try {
      await api.deleteWeeklyAd(a.id);
      setSaved(`« ${a.title} » supprimée`);
      load();
    } catch (e) {
      setError((e as ApiError).message);
    }
  }

  return (
    <div className="weekly-admin">
      <h2>Pub de la semaine</h2>
      <p className="dash-note">
        Mettez un produit en avant avec une ou plusieurs photos (8 au maximum). Elles s’affichent en plein écran, l’une après l’autre, sur{' '}
        <a href="/promo" target="_blank" rel="noreferrer">la page /promo</a> (TV du coffee shop, lien à partager sur WhatsApp ou Instagram).
        Programmez les semaines à l’avance : la page passe toute seule à la suivante.
        Plusieurs pubs sur les mêmes dates ? Elles défilent aussi à la suite. Chaque photo reste 6 secondes, ou 10 secondes si le produit n’en a qu’une.
      </p>
      {error && !editing && <p className="form-error">{error}</p>}
      {saved && <p className="notice notice--ok">{saved}</p>}

      {editing && !editing.id && <WeeklyForm editing={editing} setEditing={setEditing} onSaved={(m) => { setEditing(null); setSaved(m); load(); }} />}
      {!editing && (
        <p><button className="btn btn--accent btn--sm" onClick={startNew}>+ Nouvelle pub</button></p>
      )}

      {ads && ads.length === 0 && !editing && <p className="dash-note">Aucune pub pour le moment.</p>}
      <div className="weekly-admin__list">
        {ads?.map((a) =>
          editing?.id === a.id ? (
            <div key={a.id} style={{ gridColumn: '1 / -1' }}>
              <WeeklyForm editing={editing} setEditing={setEditing} onSaved={(m) => { setEditing(null); setSaved(m); load(); }} />
            </div>
          ) : (
            <article key={a.id} className={`weekly-ad ${a.status === 'CURRENT' ? 'weekly-ad--current' : ''}`}>
              <div className="weekly-ad__img">{a.image ? <img src={a.image} alt={a.title} /> : <span>Pas de photo</span>}
                {a.photos.length > 1 && <em className="weekly-ad__count">📷 {a.photos.length} photos</em>}
              </div>
              <div className="weekly-ad__body">
                <h3>{a.title}</h3>
                <small>du {day(a.startsOn)} au {day(a.endsOn)}</small>
                <span><span className={`badge ${STATUS[a.status].css}`}>{STATUS[a.status].label}</span></span>
                <div className="weekly-ad__actions">
                  <button className="link" onClick={() => { setSaved(null); setError(null); setEditing({ id: a.id, form: { title: a.title, description: a.description ?? '', startsOn: a.startsOn, endsOn: a.endsOn, active: a.active }, photos: a.photos }); }}>
                    Modifier
                  </button>
                  <button className="link link--danger" onClick={() => remove(a)}>Supprimer</button>
                </div>
              </div>
            </article>
          ),
        )}
      </div>
    </div>
  );
}

function WeeklyForm({ editing, setEditing, onSaved }: { editing: Editing; setEditing: (e: Editing | null) => void; onSaved: (message: string) => void }) {
  const { id, form: f, photos } = editing;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Editing['form']>) => setEditing({ ...editing, form: { ...f, ...patch } });

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    const free = MAX_PHOTOS - photos.length;
    setError(files.length > free ? `${MAX_PHOTOS} photos au maximum : seules les ${free} premières ont été ajoutées.` : null);
    setBusy(true);
    try {
      const added: Photo[] = [];
      for (const file of files.slice(0, free)) {
        const data = await shrink(file, 2160);
        added.push({ data, url: data });
      }
      setEditing({ ...editing, photos: [...photos, ...added] });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function move(from: number, to: number) {
    const next = [...photos];
    next.splice(to, 0, ...next.splice(from, 1));
    setEditing({ ...editing, photos: next });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const input = { ...f, photos: photos.map((p) => (p.data ? { data: p.data } : { id: p.id })) };
      if (id) await api.updateWeeklyAd(id, input);
      else await api.createWeeklyAd(input);
      onSaved(`« ${f.title} » enregistrée ✓`);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form new-staff weekly-form" onSubmit={submit}>
      <h3 className="form__full">{id ? `Modifier « ${f.title} »` : 'Nouvelle pub de la semaine'}</h3>
      <label>
        Produit mis en avant (affiché en grand sur la TV)
        <input value={f.title} required maxLength={60} placeholder="Affogato" onChange={(e) => set({ title: e.target.value })} />
      </label>
      <label>
        Accroche (facultatif, sous les photos)
        <input value={f.description ?? ''} maxLength={160} placeholder="Nouveau : glace vanille et espresso chaud" onChange={(e) => set({ description: e.target.value })} />
      </label>
      <label>
        Du
        <input type="date" required value={f.startsOn} onChange={(e) => set({ startsOn: e.target.value })} />
      </label>
      <label>
        Au
        <input type="date" required min={f.startsOn} value={f.endsOn} onChange={(e) => set({ endsOn: e.target.value })} />
      </label>
      <div className="form__full">
        <span className="partner-form__label">Photos ({photos.length}/{MAX_PHOTOS}) : elles défilent dans cet ordre. La page /promo s’adapte à la TV : une affiche au format 16:9 remplit tout l’écran, les autres photos s’affichent en grand avec le nom du produit et l’accroche à côté.</span>
        <div className="pair-actions">
          <label className="btn btn--outline btn--sm">
            {photos.length ? '+ Ajouter des photos' : 'Choisir les photos'}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={busy || photos.length >= MAX_PHOTOS} onChange={pick} />
          </label>
        </div>
        {photos.length > 0 && (
          <ol className="weekly-photos">
            {photos.map((p, i) => (
              <li key={`${i}-${p.id ?? p.url.length}`}>
                <img src={p.url} alt={`Photo ${i + 1}`} />
                <b>{i + 1}</b>
                <div>
                  <button type="button" disabled={busy || i === 0} onClick={() => move(i, i - 1)} aria-label={`Avancer la photo ${i + 1}`}>◀</button>
                  <button type="button" disabled={busy} onClick={() => setEditing({ ...editing, photos: photos.filter((x) => x !== p) })} aria-label={`Retirer la photo ${i + 1}`}>✕</button>
                  <button type="button" disabled={busy || i === photos.length - 1} onClick={() => move(i, i + 1)} aria-label={`Reculer la photo ${i + 1}`}>▶</button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
      <label className="check form__full">
        <input type="checkbox" checked={f.active} onChange={(e) => set({ active: e.target.checked })} /> Pub active
      </label>
      {error && <p className="form-error form__full">{error}</p>}
      <div className="form__full pair-actions">
        <button className="btn btn--accent" disabled={busy || photos.length === 0}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        <button type="button" className="btn btn--outline" onClick={() => setEditing(null)}>Annuler</button>
      </div>
    </form>
  );
}
