import { FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import { useToastStore } from '../../hooks/useToast';

export default function ToastContainer() {
  const toasts = useToastStore();
  return (
    <div className="ui-toasts" aria-live="polite">
      {toasts.map((t) => (
        <div
          className={`ui-toast${t.type === 'error' ? ' isError' : ''}`}
          key={t.id}
          role={t.type === 'error' ? 'alert' : 'status'}
        >
          {t.type === 'error' ? <FiAlertCircle aria-hidden="true" /> : <FiCheckCircle aria-hidden="true" />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  );
}
