import ConfirmDialog from "./ConfirmDialog.tsx";

interface LogoutConfirmDialogProps {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Same question on every logout button of the app (MH-180)
export default function LogoutConfirmDialog({ open, onConfirm, onCancel }: LogoutConfirmDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      icon="login"
      title="Log out?"
      message="You will need to log in again to use your account."
      confirmLabel="Log out"
      cancelLabel="Stay logged in"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
