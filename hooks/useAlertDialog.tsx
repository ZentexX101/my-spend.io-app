//hook for accessing global Alert context api
import { AlertDialogContext } from "@/providers/AlertDialogProvider";
import { useContext } from "react";

export const useAlertDialog = () => {
  const context = useContext(AlertDialogContext);
  if (!context) {
    throw new Error(
      "userAlerDialog must be used within an ALertdialog provider",
    );
  }
  return context;
};
