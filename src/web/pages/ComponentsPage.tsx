import { Circle, Inbox, Plus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Page } from '../layout/Page.tsx';
import { ThemePicker } from '../theme/ThemePicker.tsx';
import { Button } from '../ui/Button.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { List, ListRow } from '../ui/ListRow.tsx';
import { StatusDot } from '../ui/StatusDot.tsx';
import { TextField } from '../ui/TextField.tsx';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const circle = <Circle aria-hidden size={22} strokeWidth={1.5} className="text-secondary" />;

/** Internal overview of every building block, reachable only by its address. */
export function ComponentsPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const close = () => setDialogOpen(false);

  return (
    <Page title="Bausteine">
      <ThemePicker />

      <Section title="Knöpfe">
        <div className="flex flex-wrap gap-3">
          <Button variant="primary">
            <Plus aria-hidden size={18} /> Neue Aufgabe
          </Button>
          <Button>Abbrechen</Button>
          <Button variant="plain">Mehr anzeigen</Button>
          <Button variant="danger">Löschen</Button>
          <Button variant="primary" disabled>
            Gesperrt
          </Button>
        </div>
      </Section>

      <Section title="Eingabefelder">
        <div className="space-y-5">
          <TextField label="Titel" placeholder="Was ist zu tun?" />
          <TextField label="Ort" hint="Nur zur Information" defaultValue="Stadtpark" />
          <TextField
            label="E-Mail"
            error="Bitte gib eine gültige E-Mail ein."
            defaultValue="alex"
          />
        </div>
      </Section>

      <Section title="Listenzeilen und Status">
        <List>
          <ListRow leading={circle} title="Blumen gießen" />
          <ListRow
            leading={circle}
            title="Paket abholen"
            detail="Gestern, 18:00"
            trailing={<StatusDot status="overdue" />}
          />
          <ListRow
            leading={circle}
            title="Getränke für das Sommerfest bestellen und Lieferung absprechen"
            detail="Heute, 20:00 · Getränkemarkt"
            trailing={<StatusDot status="soon" />}
          />
          <ListRow title="Einladungen verschicken" trailing={<StatusDot status="done" />} />
        </List>
      </Section>

      <Section title="Dialog">
        <Button onClick={() => setDialogOpen(true)}>Dialog öffnen</Button>
        <Dialog
          open={dialogOpen}
          title="Liste löschen?"
          onClose={close}
          actions={
            <>
              <Button onClick={close}>Abbrechen</Button>
              <Button variant="danger" onClick={close}>
                Löschen
              </Button>
            </>
          }
        >
          Die Liste und ihre Aufgaben kommen in den Papierkorb.
        </Dialog>
      </Section>

      <Section title="Leerer Zustand">
        <EmptyState icon={Inbox} title="Alles geschafft">
          Neue Aufgaben erscheinen hier.
        </EmptyState>
      </Section>

      <Section title="Fehlermeldung">
        <ErrorMessage onRetry={() => undefined}>Keine Verbindung zum Server.</ErrorMessage>
      </Section>

      <Section title="Ladeanzeige">
        <Loading />
      </Section>
    </Page>
  );
}
