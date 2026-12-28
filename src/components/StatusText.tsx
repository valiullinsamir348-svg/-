import { CheckCircle2, Clock, CircleAlert, XCircle } from 'lucide-react';
import { STATUS_LABELS } from '../data/constants';
import type { RequestStatus } from '../types/journal';

interface StatusTextProps {
  status: RequestStatus;
}

const STATUS_STYLE: Record<RequestStatus, { color: string; Icon: typeof Clock }> = {
  new: { color: 'text-[#1D4ED8]', Icon: CircleAlert },
  in_progress: { color: 'text-[#B45309]', Icon: Clock },
  issued: { color: 'text-[#15803D]', Icon: CheckCircle2 },
  rejected: { color: 'text-[#B91C1C]', Icon: XCircle },
};

export function StatusText({ status }: StatusTextProps) {
  const { color, Icon } = STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium whitespace-nowrap ${color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
