import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { JournalRequest, NewRequestInput } from '../types/journal';
import { RequestForm } from './RequestForm';

interface RequestModalProps {
  schoolName: string;
  open: boolean;
  onClose: () => void;
  existingRequests: JournalRequest[];
  defaultName: string;
  defaultEmail: string;
  onCreate: (input: NewRequestInput) => Promise<void>;
  onInspectDuplicate: (request: JournalRequest) => void;
}

export function RequestModal({
  schoolName,
  open,
  onClose,
  existingRequests,
  defaultName,
  defaultEmail,
  onCreate,
  onInspectDuplicate,
}: RequestModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-request-title"
    >
      <div
        className="fixed inset-0 bg-[#141923]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-lg border border-[#E2E5EC] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E5EC] px-6 py-4">
          <div>
            <h2 id="new-request-title" className="text-[18px] font-semibold text-[#141923]">
              Новая заявка на журнал
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5B6472]">
              Поля со звёздочкой обязательны для выдачи доступа
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть форму"
            className="rounded-md p-1.5 text-[#5B6472] hover:bg-[#F3F4F6] hover:text-[#141923]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          <RequestForm
            schoolName={schoolName}
            idPrefix="modal-req"
            existingRequests={existingRequests}
            defaultName={defaultName}
            defaultEmail={defaultEmail}
            showCancel
            onCancel={onClose}
            onCreate={onCreate}
            onInspectDuplicate={(dup) => {
              onClose();
              onInspectDuplicate(dup);
            }}
            onSuccess={onClose}
          />
        </div>
      </div>
    </div>
  );
}
