import React, { useEffect } from 'react';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';
import { AppNotification } from '../types';

interface ToastProps {
  key?: string;
  notification: AppNotification;
  onClose: (id: string) => void;
}

export function Toast({ notification, onClose }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(notification.id);
    }, 4000);
    return () => clearTimeout(timer);
  }, [notification.id, onClose]);

  const getStyle = () => {
    switch (notification.type) {
      case 'success':
        return {
          bg: 'bg-emerald-50 border-emerald-200 text-emerald-800',
          icon: <CheckCircle className="h-5 w-5 text-emerald-600" />,
          progress: 'bg-emerald-500'
        };
      case 'error':
        return {
          bg: 'bg-rose-50 border-rose-200 text-rose-800',
          icon: <AlertCircle className="h-5 w-5 text-rose-600" />,
          progress: 'bg-rose-500'
        };
      case 'warning':
        return {
          bg: 'bg-amber-50 border-amber-200 text-amber-800',
          icon: <AlertCircle className="h-5 w-5 text-amber-500" />,
          progress: 'bg-amber-500'
        };
      case 'info':
      default:
        return {
          bg: 'bg-blue-50 border-blue-200 text-blue-800',
          icon: <Info className="h-5 w-5 text-blue-600" />,
          progress: 'bg-blue-500'
        };
    }
  };

  const style = getStyle();

  return (
    <div
      id={`toast-${notification.id}`}
      className={`relative flex items-center p-4 rounded-xl border ${style.bg} shadow-lg transition-all duration-300 transform translate-y-0 opacity-100 max-w-sm w-full animate-slide-in overflow-hidden`}
    >
      <div className="flex-shrink-0 mr-3">{style.icon}</div>
      <div className="flex-grow text-sm font-medium pr-6">{notification.message}</div>
      <button
        onClick={() => onClose(notification.id)}
        className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 focus:outline-none transition-colors"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-100 opacity-30">
        <div
          className={`h-full ${style.progress} animate-toast-progress`}
          style={{ animationDuration: '4000ms', animationFillMode: 'forwards' }}
        />
      </div>
    </div>
  );
}

interface ToastContainerProps {
  notifications: AppNotification[];
  onClose: (id: string) => void;
}

export function ToastContainer({ notifications, onClose }: ToastContainerProps) {
  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-3 max-w-sm w-full">
      {notifications.map((notif) => (
        <Toast key={notif.id} notification={notif} onClose={onClose} />
      ))}
    </div>
  );
}
