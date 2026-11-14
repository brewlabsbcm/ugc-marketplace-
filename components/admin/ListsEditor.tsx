'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus } from 'lucide-react';
import Button from '@/components/shared/Button';
import { addListItem, moveListItem, renameListItem, setListItemActive, type ListKey } from '@/app/actions/lists';
import { toast } from '@/lib/toast';
import { cx } from '@/lib/utils';
import styles from './ListsEditor.module.css';

export interface ListItemRow {
  id: string;
  label: string;
  value: string;
  active: boolean;
  rtl?: boolean;
}

/**
 * One list (categories, content styles, languages, equipment): add, rename,
 * hide or show, move up or down. Every change is saved straight away and
 * confirmed with a toast; the list on screen updates from the server.
 */
export default function ListsEditor({
  list,
  title,
  description,
  items,
  usage,
  unavailable,
}: {
  list: ListKey;
  title: string;
  description: string;
  items: ListItemRow[];
  /** How many creators use each value, by value. */
  usage?: Record<string, number>;
  /** Why this list can't be edited yet, e.g. a migration not applied. */
  unavailable?: string;
}) {
  const [adding, setAdding] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [isPending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);

  const run = (id: string | null, action: () => Promise<{ ok: boolean; message: string }>, after?: () => void) => {
    setBusyId(id);
    startTransition(async () => {
      const result = await toast.action(action);
      if (result?.ok) after?.();
      setBusyId(null);
    });
  };

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!adding.trim()) return;
    run('new', () => addListItem(list, adding), () => setAdding(''));
  };

  const saveRename = (e: FormEvent, id: string) => {
    e.preventDefault();
    run(id, () => renameListItem(list, id, editLabel), () => setEditingId(null));
  };

  const shown = items.filter((i) => i.active).length;

  return (
    <section className={styles.card} aria-labelledby={`list-${list}`}>
      <header className={styles.head}>
        <div>
          <h2 id={`list-${list}`} className={styles.title}>
            {title}
          </h2>
          <p className={styles.description}>{description}</p>
        </div>
        <p className={styles.count}>
          {shown} shown{items.length > shown ? `, ${items.length - shown} hidden` : ''}
        </p>
      </header>

      {unavailable ? (
        <p className={styles.unavailable}>{unavailable}</p>
      ) : (
        <>
          <ul className={styles.items}>
            {items.map((item, index) => (
              <li key={item.id} className={cx(styles.item, !item.active && styles.itemHidden)}>
                {editingId === item.id ? (
                  <form className={styles.renameForm} onSubmit={(e) => saveRename(e, item.id)}>
                    <input
                      className={styles.input}
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      aria-label={`New name for ${item.label}`}
                      autoFocus
                      maxLength={80}
                      dir={item.rtl ? 'rtl' : undefined}
                    />
                    <Button type="submit" size="small" disabled={isPending}>
                      Save
                    </Button>
                    <Button variant="ghost" size="small" onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                  </form>
                ) : (
                  <>
                    <span className={styles.label} dir={item.rtl ? 'rtl' : undefined}>
                      {item.label}
                    </span>
                    {!item.active && <span className={styles.hiddenTag}>Hidden</span>}
                    {usage && <span className={styles.usage}>{usage[item.value] ?? 0} creators</span>}
                    <span className={styles.controls}>
                      <button
                        type="button"
                        className={styles.icon}
                        onClick={() => run(item.id, () => moveListItem(list, item.id, 'up'))}
                        disabled={index === 0 || busyId !== null}
                        aria-label={`Move ${item.label} up`}
                      >
                        <ArrowUp size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.icon}
                        onClick={() => run(item.id, () => moveListItem(list, item.id, 'down'))}
                        disabled={index === items.length - 1 || busyId !== null}
                        aria-label={`Move ${item.label} down`}
                      >
                        <ArrowDown size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.icon}
                        onClick={() => {
                          setEditingId(item.id);
                          setEditLabel(item.label);
                        }}
                        disabled={busyId !== null}
                        aria-label={`Rename ${item.label}`}
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={styles.icon}
                        onClick={() => run(item.id, () => setListItemActive(list, item.id, !item.active))}
                        disabled={busyId !== null}
                        aria-label={item.active ? `Hide ${item.label} from forms` : `Show ${item.label} on forms`}
                        title={item.active ? 'Hide from forms' : 'Show on forms'}
                      >
                        {item.active ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                      </button>
                    </span>
                  </>
                )}
              </li>
            ))}
            {items.length === 0 && <li className={styles.empty}>Nothing on this list yet. Add the first one below.</li>}
          </ul>

          <form className={styles.addForm} onSubmit={add}>
            <input
              className={styles.input}
              value={adding}
              onChange={(e) => setAdding(e.target.value)}
              placeholder={`Add to ${title.toLowerCase()}`}
              aria-label={`Add to ${title.toLowerCase()}`}
              maxLength={80}
            />
            <Button type="submit" size="small" disabled={!adding.trim() || isPending}>
              <Plus size={15} aria-hidden="true" /> Add
            </Button>
          </form>
        </>
      )}
    </section>
  );
}
