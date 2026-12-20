import { ArrowLeftRight, HelpCircle, Keyboard } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { useTranslation, type TranslationKey } from '@/i18n';

export interface ShortcutsHelpModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: ReadonlyArray<{ keys: string; descriptionKey: TranslationKey }> = [
  { keys: '/', descriptionKey: 'shortcuts.slash' },
  { keys: 'N', descriptionKey: 'shortcuts.newTx' },
  { keys: '?', descriptionKey: 'shortcuts.help' },
  { keys: 'Esc', descriptionKey: 'shortcuts.esc' },
  { keys: 'Ctrl+Z / ⌘Z', descriptionKey: 'shortcuts.undo' },
];

export function ShortcutsHelpModal({ open, onClose }: ShortcutsHelpModalProps) {
  const { t } = useTranslation();

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('shortcuts.title')}
      description={t('shortcuts.description')}
      size="md"
      footer={
        <Button variant="primary" size="sm" onClick={onClose}>
          {t('common.gotIt')}
        </Button>
      }
    >
      <div className="space-y-6">
        <section aria-labelledby="shortcuts-section-title">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
            <Keyboard className="size-4 text-accent" aria-hidden="true" />
            <h3 id="shortcuts-section-title">{t('shortcuts.sectionTitle')}</h3>
          </div>
          <ul className="divide-y divide-border rounded-md border border-border bg-background/50">
            {SHORTCUTS.map(({ keys, descriptionKey }) => (
              <li
                key={keys}
                className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-sm"
              >
                <span className="text-foreground">{t(descriptionKey)}</span>
                <kbd className="shrink-0 rounded-sm border border-input-border bg-card px-2 py-0.5 font-mono text-xs font-medium text-foreground">
                  {keys}
                </kbd>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="accounting-notes-title"
          className="rounded-md border border-border bg-transfer-subtle/60 p-4"
        >
          <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-transfer">
            <ArrowLeftRight className="size-4 shrink-0" aria-hidden="true" />
            <h3 id="accounting-notes-title">{t('shortcuts.accountingTitle')}</h3>
          </div>
          <p className="text-sm leading-relaxed text-foreground">
            {t('shortcuts.accountingBody')}
          </p>
        </section>

        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <HelpCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <p>{t('shortcuts.decimalNote')}</p>
        </div>
      </div>
    </Modal>
  );
}
