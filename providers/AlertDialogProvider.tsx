import {
  AlertDialog,
  type AlertPresentation,
  type AlertType,
} from "@/components/ui/AlertDialog";
import { createContext, useCallback, useMemo, useState } from "react";

interface AlertOptions {
  message: string;
  type?: AlertType;
  title?: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  showCancel?: boolean;
  presentation?: AlertPresentation;
  loading?: boolean;
  keepOpen?: boolean;
}

export interface AlertDialogContextType {
  isVisible: boolean;
  showAlert: (options: AlertOptions) => void;
  showSuccess: (message: string, title?: string) => void;
  showError: (message: string, title?: string, onConfirm?: () => void) => void;
  showInfo: (message: string, title?: string) => void;
  showWarning: (message: string, title?: string) => void;
  showConfirm: (message: string, onConfirm: () => void, title?: string) => void;
  hideAlert: () => void;
}

//creating context api for AlertDialog

export const AlertDialogContext = createContext<
  AlertDialogContextType | undefined
>(undefined);

//default initila state

const initialOptions: AlertOptions = {
  message: "",
  type: "info",
  title: "",
  confirmText: "OK",
  cancelText: "Cancel",
  onCancel: undefined,
  onConfirm: undefined,
  showCancel: false,
  presentation: "default",
};

//context provider

export const AlertDialogProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [visible, setVisible] = useState(false);
  const [options, setOptions] = useState<AlertOptions>(initialOptions);

  const showAlert = useCallback((opts: AlertOptions) => {
    setOptions(() => ({ ...initialOptions, ...opts }));
    setVisible(true);
  }, []);

  const showError = useCallback(
    (message: string, title?: string, onConfirm?: () => void) => {
      showAlert({ type: "error", message, title: title || "Error", onConfirm });
    },
    [showAlert],
  );

  const showSuccess = useCallback(
    (message: string, title?: string) => {
      showAlert({ type: "success", message, title: title || "Success" });
    },
    [showAlert],
  );

  const showWarning = useCallback(
    (message: string, title?: string) => {
      showAlert({ type: "warning", message, title: title || "Warning" });
    },
    [showAlert],
  );

  const showInfo = useCallback(
    (message: string, title?: string) => {
      showAlert({ type: "info", message, title: title || "Info" });
    },
    [showAlert],
  );

  const showConfirm = useCallback(
    (message: string, onConfirm: () => void, title?: string) => {
      showAlert({
        type: "warning",
        onConfirm,
        message,
        title: title || "Confirm",
        confirmText: "Yes",
        cancelText: "No",
        showCancel: true,
      });
    },
    [showAlert],
  );

  //function for hide alert
  const hideAlert = useCallback(() => {
    setVisible(false);
    setOptions(initialOptions);
  }, []);

  // Ordinary actions close first; explicit reminder retry updates the same visible popup.
  const handleConfirm = useCallback(() => {
    const callback = options.onConfirm;
    if (options.loading) return;
    if (!options.keepOpen) hideAlert();
    callback?.();
  }, [options.onConfirm, options.loading, options.keepOpen, hideAlert]);

  const handleCancel = useCallback(() => {
    const callback = options.onCancel;
    if (options.loading) return;
    hideAlert();
    callback?.();
  }, [options.onCancel, options.loading, hideAlert]);

  const value: AlertDialogContextType = useMemo(
    () => ({
      isVisible: visible,
      showAlert,
      showError,
      showSuccess,
      showWarning,
      showInfo,
      showConfirm,
      hideAlert,
    }),
    [
      visible,
      showAlert,
      showError,
      showSuccess,
      showWarning,
      showInfo,
      showConfirm,
      hideAlert,
    ],
  );

  return (
    <AlertDialogContext.Provider value={value}>
      {children}
      <AlertDialog
        visible={visible}
        loading={options.loading}
        onClose={() => {
          if (!options.loading) hideAlert();
        }}
        type={options.type}
        title={options.title}
        message={options.message}
        confirmText={options.confirmText}
        cancelText={options.cancelText}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        showCancel={options.showCancel}
        presentation={options.presentation}
      />
    </AlertDialogContext.Provider>
  );
};
