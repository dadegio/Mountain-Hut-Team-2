import NewReservationForm from "../components/NewReservationForm.tsx";
import PageHeader from "../../shared/components/PageHeader.tsx";

export default function EmployeeReservationPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        icon="calendar"
        eyebrow="Staff · Front desk"
        title="New reservation"
        subtitle="For hikers who call, write or arrive at the hut."
      />

      <NewReservationForm />
    </div>
  );
}
