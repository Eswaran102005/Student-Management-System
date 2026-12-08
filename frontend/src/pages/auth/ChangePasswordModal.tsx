import React, { useState } from 'react';
import Modal from '../../components/common/Modal';
import FormField from '../../components/forms/FormField';
import LoadingButton from '../../components/common/LoadingButton';
import api from '../../services/api';
import { useToast } from '../../contexts/ToastContext';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ isOpen, onClose }) => {
  const toast = useToast();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match');
      return;
    }

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.post('/auth/change-password', {
        oldPassword,
        newPassword,
      });

      if (res.data.success) {
        toast.success('Password Updated', 'Your account credentials have been updated.');
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        onClose();
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to change password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Change Account Password"
      description="Update your account password with a strong new password."
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-left">
        {error && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/40 text-rose-700 dark:text-rose-300 text-xs font-semibold rounded-xl">
            {error}
          </div>
        )}

        <FormField
          label="Current Password"
          type="password"
          value={oldPassword}
          onChange={(e) => setOldPassword(e.target.value)}
          placeholder="Enter current password"
          required
        />

        <FormField
          label="New Password"
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="At least 8 chars, 1 uppercase, 1 number"
          required
        />

        <FormField
          label="Confirm New Password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Re-enter new password"
          required
        />

        <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EADDE0] dark:border-[#38232c]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-[#81747A] hover:text-[#292126] dark:hover:text-white"
          >
            Cancel
          </button>
          <LoadingButton type="submit" variant="primary" isLoading={isLoading}>
            Update Password
          </LoadingButton>
        </div>
      </form>
    </Modal>
  );
};

export default ChangePasswordModal;
