import React from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  AlertTriangle,
  XCircle,
  Eye,
  FileText,
} from 'lucide-react';
import type { StageStatus } from '../types/layerlock';

interface StatusTextProps {
  status: StageStatus | 'Passed' | 'Warning' | 'Blocked' | 'Pending Review' | 'Info' | 'Scheduled' | 'In Progress' | 'Mismatch Flagged';
  className?: string;
}

/**
 * Clean unboxed status indicator — uses icon + text + accessible semantic color
 * (never static pill capsules or hue-only signaling).
 */
export const StatusText: React.FC<StatusTextProps> = ({ status, className = '' }) => {
  switch (status) {
    case 'Approved':
    case 'Passed':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#156E4F] whitespace-nowrap ${className}`}>
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Rejected':
    case 'Blocked':
    case 'Mismatch Flagged':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#B42318] whitespace-nowrap ${className}`}>
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Warning':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#9A6700] whitespace-nowrap ${className}`}>
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Under Review':
    case 'Pending Review':
    case 'In Progress':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5257] whitespace-nowrap ${className}`}>
          <Eye className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Submitted':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5257] whitespace-nowrap ${className}`}>
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Pending':
    case 'Scheduled':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#9A6700] whitespace-nowrap ${className}`}>
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    case 'Locked':
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#687377] whitespace-nowrap ${className}`}>
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>{status}</span>
        </span>
      );
    default:
      return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#4A5458] whitespace-nowrap ${className}`}>
          <span>{status}</span>
        </span>
      );
  }
};
