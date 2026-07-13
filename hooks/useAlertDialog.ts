// import React, { createContext, useCallback, useContext, useState } from 'react';
// import AlertDialog, { AlertType } from '../components/ui/AlertDialog';

// interface AlertOptions {
//   type?: AlertType;
//   title?: string;
//   message: string;
//   confirmText?: string;
//   cancelText?: string;
//   onConfirm?: () => void;
//   onCancel?: () => void;
//   showCancel?: boolean;
// }

// interface AlertDialogContextType {
//   showAlert: (options: AlertOptions) => void;
//   showError: (message: string, title?: string) => void;
//   showSuccess: (message: string, title?: string) => void;
//   showWarning: (message: string, title?: string) => void;
//   showInfo: (message: string, title?: string) => void;
//   showConfirm: (message: string, onConfirm: () => void, title?: string) => void;
//   hideAlert: () => void;
// }

// const AlertDialogContext = createContext<AlertDialogContextType | undefined>(undefined);

// // ডিফল্ট বা ইনিশিয়াল স্টেট আলাদা করা হলো
// const initialOptions: AlertOptions = {
//   type: 'info',
//   message: '',
//   title: '',
//   confirmText: 'OK',
//   cancelText: 'Cancel',
//   showCancel: false,
//   onConfirm: undefined,
//   onCancel: undefined,
// };

// export function AlertDialogProvider({ children }: { children: React.ReactNode }) {
//   const [visible, setVisible] = useState(false);
//   const [options, setOptions] = useState<AlertOptions>(initialOptions);

//   const showAlert = useCallback((opts: AlertOptions) => {
//     // ডিফল্ট অপশনের সাথে নতুন অপশন মার্জ করা হলো যাতে কোনো প্রপার্টি আনডিফাইন্ড না থাকে
//     setOptions(() => ({ ...initialOptions, ...opts }));
//     setVisible(true);
//   }, []);

//   const showError = useCallback((message: string, title?: string) => {
//     showAlert({ type: 'error', message, title: title || 'Error' });
//   }, [showAlert]);

//   const showSuccess = useCallback((message: string, title?: string) => {
//     showAlert({ type: 'success', message, title: title || 'Success' });
//   }, [showAlert]);

//   const showWarning = useCallback((message: string, title?: string) => {
//     showAlert({ type: 'warning', message, title: title || 'Warning' });
//   }, [showAlert]);

//   const showInfo = useCallback((message: string, title?: string) => {
//     showAlert({ type: 'info', message, title: title || 'Info' });
//   }, [showAlert]);

//   const showConfirm = useCallback((message: string, onConfirm: () => void, title?: string) => {
//     showAlert({
//       type: 'warning',
//       message,
//       title: title || 'Confirm',
//       showCancel: true,
//       confirmText: 'Yes',
//       cancelText: 'No',
//       onConfirm,
//     });
//   }, [showAlert]);

//   // অ্যালার্ট হাইড করার পর স্টেট ক্লিন করা
//   const hideAlert = useCallback(() => {
//     setVisible(false);
//     // ২০০ মিলিসেকেন্ড ডিলে দেওয়া হয়েছে যাতে মডালের ক্লোজিং অ্যানিমেশন স্মুথ দেখায়
//     setTimeout(() => {
//       setOptions(initialOptions);
//     }, 200);
//   }, []);

//   // বাটন অ্যাকশনের পর অটোমেটিক মডাল বন্ধ করার র্যাপার
//   const handleConfirm = useCallback(() => {
//     if (options.onConfirm) options.onConfirm();
//     hideAlert(); // কাজ শেষে অটো-ক্লোজ
//   }, [options.onConfirm, hideAlert]);

//   const handleCancel = useCallback(() => {
//     if (options.onCancel) options.onCancel();
//     hideAlert(); // কাজ শেষে অটো-ক্লোজ
//   }, [options.onCancel, hideAlert]);

//   return (
//     <AlertDialogContext.Provider
//       value={{
//         showAlert,
//         showError,
//         showSuccess,
//         showWarning,
//         showInfo,
//         showConfirm,
//         hideAlert,
//       }}
//     >
//       {children}
//       <AlertDialog
//         visible={visible}
//         onClose={hideAlert}
//         type={options.type}
//         title={options.title}
//         message={options.message}
//         confirmText={options.confirmText}
//         cancelText={options.cancelText}
//         onConfirm={handleConfirm} // আপডেট করা র্যাপার ফাংশন
//         onCancel={handleCancel}   // আপডেট করা র্যাপার ফাংশন
//         showCancel={options.showCancel}
//       />
//     </AlertDialogContext.Provider>
//   );
// }

// export function useAlertDialog(): AlertDialogContextType {
//   const context = useContext(AlertDialogContext);
//   if (!context) {
//     throw new Error('useAlertDialog must be used within an AlertDialogProvider');
//   }
//   return context;
// }
