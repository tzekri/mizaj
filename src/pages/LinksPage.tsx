import { useEffect, useState } from 'react';
import { staffSession, type StaffSession } from '../api';
import { BRAND } from '../config';
import { Header } from '../components/Layout';
import { StaffLogin } from './Barista';
import LinksAdmin from './LinksAdmin';

/** Page « Liens utiles » (/liens) : tous les liens du site et leurs QR codes, pour l'équipe (connexion barista ou admin). */
export default function LinksPage() {
  const [session, setSession] = useState<StaffSession | null>(staffSession.get());

  useEffect(() => {
    document.title = `Liens utiles · ${BRAND.name}`;
  }, []);

  return (
    <>
      <section className="app-top on-dark no-print">
        <Header small />
      </section>
      <section className="section container barista">
        {session ? (
          <LinksAdmin />
        ) : (
          <StaffLogin onLogin={(s) => { staffSession.set(s); setSession(s); }} />
        )}
      </section>
    </>
  );
}
