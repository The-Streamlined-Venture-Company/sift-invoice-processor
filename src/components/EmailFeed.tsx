import React from 'react';
import { Clock, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { ProcessedEmail, ProcessingStatus } from '../types';

interface EmailFeedProps {
  emails: ProcessedEmail[];
  onEmailClick: (emailId: string) => void;
}

function EmailFeed({ emails, onEmailClick }: EmailFeedProps): JSX.Element {
  const getStatusIcon = (status: ProcessingStatus): React.ReactNode => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-success-500" />;
      case 'processing':
      case 'reprocessing':
        return <RefreshCw className="w-4 h-4 text-secondary-500 animate-spin" />;
      case 'failed':
        return <AlertCircle className="w-4 h-4 text-error-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: ProcessingStatus): string => {
    const baseClasses = "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium";
    switch (status) {
      case 'completed':
        return `${baseClasses} bg-success-100 text-success-800`;
      case 'processing':
      case 'reprocessing':
        return `${baseClasses} bg-secondary-100 text-secondary-800`;
      case 'failed':
        return `${baseClasses} bg-error-100 text-error-800`;
      default:
        return `${baseClasses} bg-gray-100 text-gray-800`;
    }
  };

  if (emails.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-400 mb-2">
          <Clock className="w-12 h-12 mx-auto" />
        </div>
        <p className="text-gray-500">No emails processed yet</p>
        <p className="text-sm text-gray-400 mt-1">
          Forward invoices to your AgentMail inbox to get started
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {emails.map((email) => (
        <div
          key={email.id}
          onClick={() => onEmailClick(email.id)}
          className="border border-gray-100 rounded-soft p-4 hover:shadow-soft transition-all duration-200 cursor-pointer hover:border-gray-200 animate-slide-up"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-start space-x-3 flex-1">
              <div className="mt-1">
                {getStatusIcon(email.processing_status)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2 mb-1">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {email.email_subject || 'No subject'}
                  </p>
                  {email.confidence_score && email.processing_status === 'completed' && (
                    <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                      {email.confidence_score}% confidence
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-600 truncate">
                  From: {email.email_from || 'Unknown sender'}
                </p>
                {email.extracted_data?.data && email.processing_status === 'completed' && (
                  <div className="mt-2 flex items-center space-x-4 text-xs text-gray-500">
                    {email.extracted_data.data.vendor && (
                      <span>Vendor: {email.extracted_data.data.vendor}</span>
                    )}
                    {email.extracted_data.data.total && (
                      <span>Amount: ${email.extracted_data.data.total}</span>
                    )}
                    {email.extracted_data.data.invoice_number && (
                      <span>Invoice: {email.extracted_data.data.invoice_number}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end space-y-2">
              <span className={getStatusBadge(email.processing_status)}>
                {email.processing_status}
              </span>
              <span className="text-xs text-gray-500">
                {format(new Date(email.created_at), 'MMM d, h:mm a')}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default EmailFeed;