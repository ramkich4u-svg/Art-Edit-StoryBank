import React, { useState } from 'react';
import { 
  User, 
  Mail, 
  Building, 
  ShieldCheck, 
  FileText, 
  Camera, 
  Lock, 
  RefreshCw 
} from 'lucide-react';
import { UserProfile } from '../types';
import { compressImage } from '../utils/compressor';

interface ProfileViewProps {
  user: UserProfile | null;
  uploadedCount: number;
  onUpdateProfilePhoto: (base64Photo: string) => Promise<void>;
  onChangePassword: (currentPass: string, newPass: string) => Promise<void>;
  addNotification: (message: string, type: 'success' | 'info' | 'warning' | 'error') => void;
}

export function ProfileView({
  user,
  uploadedCount,
  onUpdateProfilePhoto,
  onChangePassword,
  addNotification
}: ProfileViewProps) {
  // Password change form
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [isChangingPass, setIsChangingPass] = useState(false);

  // Avatar simulation with client-side image compression
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      // Compress to max 300x300 pixels with 0.8 quality
      const compressedBase64 = await compressImage(file, 300, 300, 0.8);
      await onUpdateProfilePhoto(compressedBase64);
      addNotification('Profile photo updated successfully!', 'success');
    } catch (err: any) {
      console.error("Avatar compression/upload error:", err);
      addNotification(err.message || 'Error updating photo', 'error');
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPass || !newPass || !confirmPass) {
      addNotification('Please fill in all security fields.', 'warning');
      return;
    }
    if (newPass !== confirmPass) {
      addNotification('New passwords do not match.', 'warning');
      return;
    }
    if (newPass.length < 6) {
      addNotification('Password must be at least 6 characters long.', 'warning');
      return;
    }

    setIsChangingPass(true);
    try {
      await onChangePassword(currentPass, newPass);
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
      addNotification('Password changed successfully!', 'success');
    } catch (err: any) {
      addNotification(err.message || 'Error updating password. Verify your current password.', 'error');
    } finally {
      setIsChangingPass(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      {/* Page Title */}
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900 font-sans tracking-tight">User Settings</h2>
        <p className="text-sm text-slate-500 mt-1">Audit profile credentials, department rosters, and security keys.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card Summary */}
        <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 text-center space-y-5 flex flex-col items-center">
          <div className="relative">
            <div className="h-28 w-28 rounded-full border-4 border-slate-50 shadow-inner overflow-hidden bg-slate-100 flex items-center justify-center">
              {user?.profilePhoto ? (
                <img src={user.profilePhoto} alt={user.name} className="h-full w-full object-cover" />
              ) : (
                <User className="h-12 w-12 text-slate-400" />
              )}
            </div>
            
            {/* Camera Overlay */}
            <label className="absolute bottom-1 right-1 h-8 w-8 bg-[#0F4C81] hover:bg-[#0F4C81]/90 text-white rounded-full flex items-center justify-center cursor-pointer shadow-md transition-transform active:scale-95">
              <Camera className="h-4 w-4" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </label>
          </div>

          <div>
            <h3 className="font-bold text-lg text-slate-900 leading-snug">{user?.name}</h3>
            <span className="inline-block mt-1 px-3 py-0.5 text-xs font-bold bg-blue-50 text-[#0F4C81] border border-blue-100 rounded-md uppercase tracking-wider">
              {user?.role}
            </span>
          </div>

          <div className="w-full border-t border-slate-100 pt-4 space-y-3.5 text-left text-xs">
            <div className="flex items-center gap-2.5 text-slate-600">
              <Mail className="h-4 w-4 text-slate-400 flex-shrink-0" />
              <span className="truncate">{user?.email}</span>
            </div>

            <div className="flex items-center gap-2.5 text-slate-600">
              <Building className="h-4 w-4 text-slate-400 flex-shrink-0" />
              <span>{user?.department || 'Not assigned'}</span>
            </div>

            <div className="flex items-center gap-2.5 text-slate-600">
              <FileText className="h-4 w-4 text-slate-400 flex-shrink-0" />
              <span className="font-semibold text-slate-700">{uploadedCount} Stories uploaded</span>
            </div>
          </div>
        </div>

        {/* Security & Settings Edit Forms */}
        <div className="lg:col-span-2 space-y-6">
          {/* Profile particulars (Read only overview) */}
          <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 space-y-4">
            <h4 className="font-bold text-slate-900 text-base flex items-center gap-2 font-sans tracking-tight">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              Roster Credentials
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-medium text-slate-500">
              <div className="p-3 bg-[#F8FAFC] rounded-lg border border-slate-200">
                <span className="block text-slate-400">FULL NAME</span>
                <span className="text-sm font-semibold text-slate-800 mt-0.5 block">{user?.name}</span>
              </div>

              <div className="p-3 bg-[#F8FAFC] rounded-lg border border-slate-200">
                <span className="block text-slate-400">EMAIL ADDRESS</span>
                <span className="text-sm font-semibold text-slate-800 mt-0.5 block">{user?.email}</span>
              </div>

              <div className="p-3 bg-[#F8FAFC] rounded-lg border border-slate-200">
                <span className="block text-slate-400">ORGANIZATION ROLE</span>
                <span className="text-sm font-semibold text-slate-800 mt-0.5 block">{user?.role}</span>
              </div>

              <div className="p-3 bg-[#F8FAFC] rounded-lg border border-slate-200">
                <span className="block text-slate-400">EDITORIAL DEPARTMENT</span>
                <span className="text-sm font-semibold text-slate-800 mt-0.5 block">{user?.department || 'Unassigned Desk'}</span>
              </div>
            </div>
          </div>

          {/* Change password section */}
          <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 space-y-4">
            <h4 className="font-bold text-slate-900 text-base flex items-center gap-2 font-sans tracking-tight">
              <Lock className="h-5 w-5 text-[#0F4C81]" />
              Change Credentials Key
            </h4>

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Current Password</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800 font-mono"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">New Password</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800 font-mono"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">Confirm Password</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={confirmPass}
                    onChange={(e) => setConfirmPass(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isChangingPass}
                  className="px-6 py-2 bg-[#0F4C81] hover:bg-[#0F4C81]/90 text-white rounded-lg text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  {isChangingPass && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                  Update Security Password
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
