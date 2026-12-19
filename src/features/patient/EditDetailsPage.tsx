import { useNavigate, useParams } from 'react-router';
import { usePatient, useVisit } from '../../db/hooks';
import { updatePatient, updateVisit } from '../../db/repo';
import { showToast } from '../../components/toast';
import { formForEdit, toPatientFields, toVisitFields } from '../newVisit/formState';
import { VisitForm } from '../newVisit/VisitForm';

export function EditDetailsPage() {
  const { visitId } = useParams();
  const navigate = useNavigate();
  const visit = useVisit(visitId);
  const patient = usePatient(visit?.patientId);
  if (!visit || !patient) return visit === null ? <p className="muted">Visit not found.</p> : null;

  const back = () => void navigate(`/v/${visit.id}`, { replace: true });
  return (
    <section>
      <h1 style={{ marginBottom: 16 }}>Edit details · {patient.mrNo}</h1>
      <VisitForm
        key={visit.id}
        initial={formForEdit(patient, visit)}
        mode="edit"
        submitLabel="Save changes"
        onCancel={back}
        onSubmit={async (s) => {
          const now = Date.now();
          await updatePatient(patient.id, toPatientFields(s), now);
          await updateVisit(visit.id, toVisitFields(s), now);
          showToast('Details saved');
          back();
        }}
      />
    </section>
  );
}
