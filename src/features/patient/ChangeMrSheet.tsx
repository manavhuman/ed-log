import { useState } from 'react';
import type { Patient } from '../../db/types';
import { InvalidMrNoError, MrNoTakenError, changeMrNo } from '../../db/repo';
import { checkMrNo } from '../../lib/mrNo';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { MrNoInput } from '../../components/MrNoInput';
import { showToast } from '../../components/toast';

export function ChangeMrSheet({ patient, onClose }: { patient: Patient; onClose: () => void }) {
  const [value, setValue] = useState(patient.isTempId ? '' : patient.mrNo);
  const [error, setError] = useState<string>();
  const check = checkMrNo(value);

  const save = async () => {
    if (check.error) return setError(check.error);
    try {
      await changeMrNo(patient.id, value, Date.now());
      showToast(`MR No. set to ${check.value}`);
      onClose();
    } catch (e) {
      if (e instanceof MrNoTakenError) {
        setError(
          e.isDeleted
            ? `${e.mrNo} belongs to a patient in Trash`
            : `${e.mrNo} already belongs to another patient`,
        );
      } else if (e instanceof InvalidMrNoError) setError(e.message);
      else setError('Could not save. Try again.');
    }
  };

  return (
    <BottomSheet title="Change MR No." onClose={onClose}>
      <p className="muted">
        Current: {patient.mrNo}. Everything else stays linked to this patient.
      </p>
      <MrNoInput
        label="New MR No."
        value={value}
        onChange={(v) => {
          setValue(v);
          setError(undefined);
        }}
        error={error}
        onEnter={() => void save()}
        autoFocus
      />
      <Button variant="primary" onClick={() => void save()} disabled={value.trim() === ''}>
        Save MR No.
      </Button>
    </BottomSheet>
  );
}
