import React, { useState, useMemo } from 'react';
import { 
  Shield, 
  Users, 
  FileText, 
  BarChart3, 
  CheckCircle, 
  Clock, 
  Trash2, 
  Edit3, 
  Eye, 
  HardDrive, 
  Key, 
  Building,
  RefreshCw 
} from 'lucide-react';
import { Story, UserProfile, UserRole } from '../types';

interface AdminPanelProps {
  stories: Story[];
  users: UserProfile[];
  onPreviewStory: (story: Story) => void;
  onEditStory: (story: Story) => void;
  onDeleteStory: (id: string) => void;
  onUpdateStoryStatus: (id: string, status: 'Draft' | 'Published' | 'Archived') => Promise<void>;
  onUpdateUserRole: (uid: string, role: UserRole) => Promise<void>;
  onUpdateUserDepartment: (uid: string, department: string) => Promise<void>;
  onResetUserPassword: (email: string) => Promise<void>;
  onAddUser?: (user: Partial<UserProfile>) => Promise<void>;
  onRemoveUser?: (uid: string) => Promise<void>;
  addNotification: (message: string, type: 'success' | 'info' | 'warning' | 'error') => void;
}

type AdminSubTab = 'stories' | 'users' | 'analytics';

export function AdminPanel({
  stories,
  users,
  onPreviewStory,
  onEditStory,
  onDeleteStory,
  onUpdateStoryStatus,
  onUpdateUserRole,
  onUpdateUserDepartment,
  onResetUserPassword,
  addNotification,
  onAddUser,
  onRemoveUser
}: AdminPanelProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('stories');

  // Search/Filters in Admin panel
  const [storySearch, setStorySearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', department: '', role: 'Writer' as UserRole });

  // Password reset state
  const [resettingUid, setResettingUid] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<{uid: string, name: string} | null>(null);

  // Compute stats
  const stats = useMemo(() => {
    let totalSize = 0; // characters/approx bytes of story data + base64s
    stories.forEach(s => {
      totalSize += s.content.length;
      if (s.wordFileUrl) totalSize += s.wordFileUrl.length;
      if (s.pdfUrl) totalSize += s.pdfUrl.length;
      if (s.images) s.images.forEach(img => totalSize += img.length);
    });

    // Storage in MB approx
    const storageMB = (totalSize / (1024 * 1024)).toFixed(2);

    const published = stories.filter(s => s.status === 'Published').length;
    const drafts = stories.filter(s => s.status === 'Draft').length;
    const archived = stories.filter(s => s.status === 'Archived').length;

    return {
      storageMB,
      published,
      drafts,
      archived,
      totalUsers: users.length,
      totalStories: stories.length
    };
  }, [stories, users]);

  // Story approvals list
  const filteredStories = useMemo(() => {
    return stories.filter(s => {
      const q = storySearch.toLowerCase().trim();
      return !q || 
        s.title.toLowerCase().includes(q) ||
        s.authorName.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q);
    });
  }, [stories, storySearch]);

  // Users filter
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const q = userSearch.toLowerCase().trim();
      return !q || 
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q);
    });
  }, [users, userSearch]);

  const handleStatusChange = async (storyId: string, status: 'Draft' | 'Published' | 'Archived') => {
    try {
      await onUpdateStoryStatus(storyId, status);
      addNotification(`Story status updated to ${status}.`, 'success');
    } catch (err: any) {
      addNotification(err.message || 'Error updating status', 'error');
    }
  };

  const handleRoleChange = async (uid: string, role: UserRole) => {
    if (role === 'Admin') {
      const existingAdmin = users.find(u => u.role === 'Admin' && u.uid !== uid);
      if (existingAdmin) {
        addNotification(`There can only be one Admin in the organization (${existingAdmin.name}).`, 'error');
        return;
      }
    }
    try {
      await onUpdateUserRole(uid, role);
      addNotification(`User role updated to ${role}.`, 'success');
    } catch (err: any) {
      addNotification(err.message || 'Error updating user role', 'error');
    }
  };

  
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailVal = newUser.email.trim();
    const nameVal = newUser.name.trim();
    if (!nameVal || !emailVal) {
      addNotification('Name and email are required.', 'error');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailVal)) {
      addNotification('Please enter a valid email address.', 'error');
      return;
    }

    if (newUser.role === 'Admin') {
      const existingAdmin = users.find(u => u.role === 'Admin');
      if (existingAdmin) {
        addNotification(`There can only be one Admin in the organization (${existingAdmin.name}).`, 'error');
        return;
      }
    }
    if (onAddUser) {
      await onAddUser({
        ...newUser,
        name: nameVal,
        email: emailVal,
        department: newUser.department.trim()
      });
      setIsAddingUser(false);
      setNewUser({ name: '', email: '', department: '', role: 'Writer' });
    }
  };

  const handleRemoveClick = (uid: string, name: string) => {
    setUserToDelete({uid, name});
  };

  const confirmRemove = async () => {
    if (userToDelete && onRemoveUser) {
      await onRemoveUser(userToDelete.uid);
      setUserToDelete(null);
    }
  };

  const handleDeptChange = async (uid: string, dept: string) => {
    try {
      await onUpdateUserDepartment(uid, dept);
      addNotification('User department updated successfully.', 'success');
    } catch (err: any) {
      addNotification(err.message || 'Error updating department', 'error');
    }
  };

  const handleResetPassword = async (user: UserProfile) => {
    setResettingUid(user.uid);
    try {
      await onResetUserPassword(user.email);
      addNotification(`Security password reset instruction has been sent to ${user.email}.`, 'success');
    } catch (err: any) {
      addNotification(err.message || 'Error triggering credentials reset', 'error');
    } finally {
      setResettingUid(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {userToDelete && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-[100] p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 animate-fade-in">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Remove User</h3>
            <p className="text-sm text-slate-600 mb-6">Are you sure you want to remove user "{userToDelete.name}"? This action cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setUserToDelete(null)} className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer">Cancel</button>
              <button onClick={confirmRemove} className="px-4 py-2 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer">Remove User</button>
            </div>
          </div>
        </div>
      )}
      {/* Panel header */}
      <div className="flex items-center gap-2.5">
        <Shield className="h-7 w-7 text-[#0F4C81]" />
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 font-sans tracking-tight">Admin Control Panel</h2>
          <p className="text-sm text-slate-500 mt-1">Supervise organization-level stories, roles, metadata taxonomy, and statistics.</p>
        </div>
      </div>

      {/* Sub tabs navigation */}
      <div className="border-b border-slate-200 flex gap-4">
        {(['stories', 'users', 'analytics'] as AdminSubTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setSubTab(tab)}
            className={`pb-3.5 px-1 text-sm font-semibold border-b-2 transition-all capitalize flex items-center gap-2 cursor-pointer ${
              subTab === tab 
                ? 'border-[#0F4C81] text-[#0F4C81]' 
                : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
          >
            {tab === 'stories' && <FileText className="h-4 w-4" />}
            {tab === 'users' && <Users className="h-4 w-4" />}
            {tab === 'analytics' && <BarChart3 className="h-4 w-4" />}
            {tab}
          </button>
        ))}
      </div>

      {/* Story Audit sub-tab */}
      {subTab === 'stories' && (
        <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Stories & Approvals Audit</h3>
              <p className="text-xs text-slate-400 font-medium">Review status logs, edit content entries, and trigger publication</p>
            </div>
            
            <input
              type="text"
              placeholder="Filter by Title, Author, Category..."
              value={storySearch}
              onChange={(e) => setStorySearch(e.target.value)}
              className="px-4 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-slate-800 w-full md:w-72 bg-white shadow-sm"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider bg-[#F8FAFC]">
                  <th className="py-3 px-4">Story Details</th>
                  <th className="py-3 px-4">Author / Dept</th>
                  <th className="py-3 px-4">Upload Date</th>
                  <th className="py-3 px-4 text-center">Status Control</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStories.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                      No matching stories found.
                    </td>
                  </tr>
                ) : (
                  filteredStories.map((story) => (
                    <tr key={story.id} className="border-b border-slate-100 hover:bg-slate-50/40 transition-colors">
                      <td className="py-3.5 px-4 max-w-xs md:max-w-md">
                        <div className="font-semibold text-slate-900 truncate">{story.title}</div>
                        <div className="text-[10px] text-slate-400 font-medium mt-1 uppercase tracking-wide">
                          {story.category} • {story.theme}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        <div>{story.authorName}</div>
                        <div className="text-[10px] text-slate-400 font-medium mt-0.5">{story.department}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 font-medium">
                        {new Date(story.uploadDate).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex justify-center">
                          <select
                            value={story.status}
                            onChange={(e) => handleStatusChange(story.id, e.target.value as any)}
                            className={`px-2.5 py-1 text-xs font-bold rounded-lg focus:outline-none cursor-pointer ${
                              story.status === 'Published'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : story.status === 'Draft'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            <option value="Draft">Draft</option>
                            <option value="Published">Published</option>
                            <option value="Archived">Archived</option>
                          </select>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1 flex justify-end">
                        <button
                          onClick={() => onPreviewStory(story)}
                          className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                          title="Preview"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => onEditStory(story)}
                          className="p-1.5 hover:bg-slate-200 text-amber-600 rounded-lg transition-colors cursor-pointer"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to delete story "${story.title}"?`)) {
                              onDeleteStory(story.id);
                            }
                          }}
                          className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Users sub-tab */}
      {subTab === 'users' && (
        <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-lg">Staff & Role Directory</h3>
              <p className="text-xs text-slate-400 font-medium">Reassign staff responsibilities, update departments, and dispatch credentials reset requests</p>
            </div>
            
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Search by Name, Email, Dept..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="px-4 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-slate-800 w-full md:w-72 bg-white shadow-sm"
              />
              <button
                onClick={() => setIsAddingUser(!isAddingUser)}
                className="px-4 py-2 bg-[#0F4C81] hover:bg-[#0F4C81]/90 text-white rounded-lg text-xs font-bold shadow-sm transition-all whitespace-nowrap"
              >
                {isAddingUser ? 'Cancel' : '+ Add Staff'}
              </button>
            </div>
          </div>
          
          {isAddingUser && (
            <form onSubmit={handleAddSubmit} className="bg-slate-50 p-4 rounded-lg border border-slate-200 flex flex-wrap gap-4 items-end animate-fade-in">
              <div className="flex-1 min-w-[150px]">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Name</label>
                <input type="text" required value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} className="w-full px-3 py-2 text-xs rounded border border-slate-200 focus:outline-none focus:border-[#2A7DE1]" placeholder="e.g. John Doe" />
              </div>
              <div className="flex-1 min-w-[150px]">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Email</label>
                <input type="email" required value={newUser.email} onChange={e => setNewUser({...newUser, email: e.target.value})} className="w-full px-3 py-2 text-xs rounded border border-slate-200 focus:outline-none focus:border-[#2A7DE1]" placeholder="e.g. user@storybank.com" />
              </div>
              <div className="flex-1 min-w-[120px]">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Center</label>
                <input type="text" value={newUser.department} onChange={e => setNewUser({...newUser, department: e.target.value})} className="w-full px-3 py-2 text-xs rounded border border-slate-200 focus:outline-none focus:border-[#2A7DE1]" placeholder="e.g. Cochin" />
              </div>
              <div className="w-[120px]">
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Role</label>
                <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value as UserRole})} className="w-full px-3 py-2 text-xs rounded border border-slate-200 focus:outline-none focus:border-[#2A7DE1] bg-white cursor-pointer">
                  <option value="Writer">Writer</option>
                  <option value="Editor">Editor</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
              <button type="submit" className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold shadow-sm transition-all">
                Save User
              </button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider bg-[#F8FAFC]">
                  <th className="py-3 px-4">Profile Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Department / Desk</th>
                  <th className="py-3 px-4">Role Assigned</th>
                  <th className="py-3 px-4">Reset Key</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400 font-medium">
                      No staff members match search filters.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((profile) => (
                    <tr key={profile.uid} className="border-b border-slate-100 hover:bg-slate-50/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-blue-600 text-[10px]">
                            {profile.profilePhoto ? (
                              <img src={profile.profilePhoto} alt={profile.name} className="h-full w-full rounded-full object-cover" />
                            ) : (
                              profile.name.substring(0, 2).toUpperCase()
                            )}
                          </div>
                          <span className="font-semibold text-slate-900">{profile.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-medium">{profile.email}</td>
                      <td className="py-3.5 px-4">
                        <input
                          type="text"
                          value={profile.department}
                          onChange={(e) => handleDeptChange(profile.uid, e.target.value)}
                          className="px-2.5 py-1 rounded-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-xs w-36 font-semibold bg-white text-slate-800"
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={profile.role}
                          onChange={(e) => handleRoleChange(profile.uid, e.target.value as any)}
                          className="px-2.5 py-1.5 border border-slate-200 rounded-md font-bold text-slate-700 bg-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1]"
                        >
                          <option value="Writer">Writer</option>
                          <option value="Editor">Editor</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleResetPassword(profile)}
                          disabled={resettingUid === profile.uid}
                          className="px-3 py-1 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg border border-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                        >
                          {resettingUid === profile.uid ? (
                             <RefreshCw className="h-3 w-3 animate-spin" />
                          ) : (
                            <Key className="h-3 w-3 text-slate-500" />
                          )}
                          Reset Key
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleRemoveClick(profile.uid, profile.name)}
                          className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center"
                          title="Remove User"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Analytics sub-tab */}
      {subTab === 'analytics' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Storage Details card */}
          <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 space-y-4">
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2 border-b border-slate-100 pb-3 font-sans tracking-tight">
              <HardDrive className="h-5 w-5 text-[#0F4C81]" />
              Document Storage Audit
            </h3>
            
            <div className="space-y-3">
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100 text-xs">
                <span className="text-slate-400 font-bold">RESOURCES SIZE</span>
                <span className="font-bold text-slate-800">{stats.storageMB} MB</span>
              </div>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100 text-xs">
                <span className="text-slate-400 font-bold">TOTAL STORIES</span>
                <span className="font-bold text-slate-800">{stats.totalStories}</span>
              </div>
              <div className="flex justify-between items-center py-1.5 text-xs text-slate-800">
                <span className="text-slate-400 font-bold">STAFF MEMBERS</span>
                <span className="font-bold text-slate-800">{stats.totalUsers}</span>
              </div>

              <div className="bg-blue-50/40 p-3.5 rounded-lg border border-blue-100 mt-4">
                <p className="text-[10px] text-[#0F4C81] leading-relaxed font-semibold">
                  Note: Attachment uploads are stored as base64 strings securely within custom document payloads in the database.
                </p>
              </div>
            </div>
          </div>

          {/* Upload Rate and Breakdown */}
          <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 space-y-4 md:col-span-2">
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2 border-b border-slate-100 pb-3 font-sans tracking-tight">
              <BarChart3 className="h-5 w-5 text-[#0F4C81]" />
              Taxonomy Statistics
            </h3>

            <div className="grid grid-cols-3 gap-4">
              <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-lg text-center">
                <CheckCircle className="h-5 w-5 text-emerald-600 mx-auto" />
                <span className="block text-2xl font-black text-slate-900 mt-2">{stats.published}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Published</span>
              </div>

              <div className="bg-amber-50 border border-amber-100 p-4 rounded-lg text-center">
                <Clock className="h-5 w-5 text-amber-500 mx-auto" />
                <span className="block text-2xl font-black text-slate-900 mt-2">{stats.drafts}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Drafts</span>
              </div>

              <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg text-center">
                <Building className="h-5 w-5 text-slate-500 mx-auto" />
                <span className="block text-2xl font-black text-slate-900 mt-2">{stats.archived}</span>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Archived</span>
              </div>
            </div>

            {/* Simulated bar charts */}
            <div className="space-y-3 pt-3">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Publication Efficiency Index</h4>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                  <span>Drafts awaiting approval</span>
                  <span>{stats.drafts} stories</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-amber-500" 
                    style={{ width: `${stats.totalStories > 0 ? (stats.drafts / stats.totalStories) * 100 : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
