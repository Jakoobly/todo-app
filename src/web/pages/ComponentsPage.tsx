import { CalendarDays, Circle, Clock, Inbox, MapPin, Plus, StickyNote } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Page } from '../layout/Page.tsx';
import { ThemePicker } from '../theme/ThemePicker.tsx';
import { Button } from '../ui/Button.tsx';
import { DetailGroup, DetailRow } from '../ui/DetailRow.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { EmptyState, ErrorMessage, Loading } from '../ui/Feedback.tsx';
import { List, ListRow } from '../ui/ListRow.tsx';
import { Sheet } from '../ui/Sheet.tsx';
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
  const [taskOpen, setTaskOpen] = useState(false);
  const openTask = () => setTaskOpen(true);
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

      <Section title="Aufgaben mit Details auf Tipp">
        <List>
          <ListRow leading={circle} title="Blumen gießen" onOpen={openTask} />
          <ListRow
            leading={circle}
            title="Paket abholen"
            status="overdue"
            detail="Gestern, 18:00"
            onOpen={openTask}
          />
          <ListRow
            leading={circle}
            title="Getränke für das Sommerfest bestellen"
            status="soon"
            detail="Heute, 20:00"
            onOpen={openTask}
          />
          <ListRow title="Einladungen verschicken" status="done" />
        </List>
        <p className="mt-2 text-sm text-secondary">Tippe auf eine Aufgabe, um Details zu öffnen.</p>
        <Sheet open={taskOpen} title="Details" onClose={() => setTaskOpen(false)}>
          <TextField label="Titel" defaultValue="Getränke für das Sommerfest bestellen" />
          <DetailGroup>
            <DetailRow icon={CalendarDays} label="Datum" value="Heute">
              <TextField label="Datum" type="date" />
            </DetailRow>
            <DetailRow icon={Clock} label="Uhrzeit" value="20:00">
              <TextField label="Uhrzeit" type="time" defaultValue="20:00" />
            </DetailRow>
          </DetailGroup>
          <DetailGroup>
            <DetailRow icon={StickyNote} label="Notizen">
              <TextField label="Notizen" />
            </DetailRow>
            <DetailRow icon={MapPin} label="Ort" value="Getränkemarkt">
              <TextField label="Ort" defaultValue="Getränkemarkt" />
            </DetailRow>
          </DetailGroup>
        </Sheet>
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
