/**
 * Export Button Component
 * Triggers export modal for document exports
 */

import React from 'react';
import { Download } from 'lucide-react';

interface ExportButtonProps {
  onClick: () => void;
  disabled?: boolean;
  selectedCount?: number;
  className?: string;
}

export const ExportButton: React.FC<ExportButtonProps> = ({
  onClick,
  disabled = false,
  selectedCount = 0,
  className = ''
}) => {
  const buttonText = selectedCount > 0 
    ? `Export ${selectedCount} Selected`
    : 'Export All';

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        inline-flex items-center gap-2 px-4 py-2 
        bg-blue-600 text-white rounded-lg
        hover:bg-blue-700 transition-colors
        disabled:opacity-50 disabled:cursor-not-allowed
        ${className}
      `}
      title="Export documents"
    >
      <Download className="w-4 h-4" />
      <span>{buttonText}</span>
    </button>
  );
};

export default ExportButton;