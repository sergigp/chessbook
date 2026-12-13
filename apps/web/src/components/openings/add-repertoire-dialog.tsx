import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { Side } from '@chessbook/domain/chess/side';
import { useToast } from '../../hooks/use-toast';
import { useCreateRepertoire } from '../../queries/repertoires';
import { routes } from '../../routes';
import { Button } from '../ui/button';
import { Dialog } from '../ui/dialog';
import { Segmented } from '../ui/segmented';
import fields from '../ui/fields.module.css';
import styles from './openings.module.css';

export function AddRepertoireDialog({ open, onClose }: { readonly open: boolean; readonly onClose: () => void }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [name, setName] = useState('');
  const [side, setSide] = useState<Side>('white');
  const create = useCreateRepertoire();
  const submit = () =>
    create.mutate(
      { name: name.trim(), side },
      {
        onSuccess: (repertoire) => {
          onClose();
          setName('');
          void navigate(routes.build(repertoire.id));
        },
        onError: (error) => toast.show(error.message, { tone: 'danger' }),
      },
    );
  const valid = name.trim().length > 0 && name.trim().length <= 80;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add a repertoire"
      description="For example a second weapon against 1.e4, or a repertoire just for blitz."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!valid} loading={create.isPending} onClick={submit}>
            Create and start building
          </Button>
        </>
      }
    >
      <form
        className={styles.addForm}
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) submit();
        }}
      >
        <label className={fields.field}>
          <span className={fields.fieldLabel}>Name</span>
          <input
            className={fields.input}
            value={name}
            autoFocus
            maxLength={80}
            placeholder="Sicilian Najdorf"
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div className={fields.field}>
          <span className={fields.fieldLabel}>I play with</span>
          <Segmented
            label="Side"
            options={[
              { id: 'white', label: 'White' },
              { id: 'black', label: 'Black' },
            ]}
            value={side}
            onChange={setSide}
          />
        </div>
      </form>
    </Dialog>
  );
}
