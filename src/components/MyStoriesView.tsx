import React, { useMemo, useState } from 'react';
import { 
  FileText, 
  Search, 
  Eye, 
  Edit3, 
  Trash2, 
  FileDown, 
  Calendar,
} from 'lucide-react';
import { Story, UserProfile } from '../types';
import { generateWordHtml } from '../utils/download';

interface MyStoriesViewProps {
  stories: Story[];
  user: UserProfile | null;
  onPreviewStory: (story: Story) => void;
  onEditStory: (story: Story) => void;
  onDeleteStory: (id: string) => void;
  addNotification: (message: string, type: 'success' | 'info' | 'warning' | 'error') => void;
}

export function MyStoriesView({
  stories,
  user,
  onPreviewStory,
  onEditStory,
  onDeleteStory,
  addNotification
}: MyStoriesViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const isEditorOrAdmin = user?.role === 'Editor' || user?.role === 'Admin';
  const [filterScope, setFilterScope] = useState<'all' | 'mine'>(isEditorOrAdmin ? 'all' : 'mine');

  // Filter based on selected scope
  const myStories = useMemo(() => {
    if (filterScope === 'all') {
      return stories;
    }
    return stories.filter(s => s.authorId === user?.uid);
  }, [stories, user, filterScope]);

  // Filter list by simple query
  const filteredMyStories = useMemo(() => {
    return myStories.filter(story => {
      const q = searchTerm.toLowerCase().trim();
      return !q || 
        story.title.toLowerCase().includes(q) ||
        story.theme.toLowerCase().includes(q) ||
        story.category.toLowerCase().includes(q) ||
        story.keywords.some(tag => tag.toLowerCase().includes(q));
    });
  }, [myStories, searchTerm]);

  const triggerDownload = (story: Story, format: 'doc' | 'pdf') => {
    addNotification(`Generating ${format.toUpperCase()} download for "${story.title}"...`, 'info');
    
    setTimeout(() => {
      if (format === 'doc') {
        if (story.wordFileUrl && story.wordFileName) {
          const a = document.createElement('a');
          a.href = story.wordFileUrl;
          a.download = story.wordFileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } else {
          const htmlContent = generateWordHtml(story);
          const blob = new Blob([htmlContent], { type: 'application/msword' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${story.title.replace(/\s+/g, '_')}_Editorial_Bank.doc`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      } else {
        if (story.pdfUrl && story.pdfFileName) {
          const a = document.createElement('a');
          a.href = story.pdfUrl;
          a.download = story.pdfFileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } else {
          const text = `STORY TITLE: ${story.title}\nTHEME: ${story.theme}\nWRITER NAME: ${story.authorName}\nDATE OF PUBLICATION: ${story.publicationDate}\nINTRO: ${story.intro || ''}\nBLURB: ${story.blurb || ''}\n\nBODY CONTENT:\n${story.content}`;
          const blob = new Blob([text], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${story.title.replace(/\s+/g, '_')}_Editorial_Bank.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      }
      addNotification(`Download started successfully!`, 'success');
    }, 500);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 font-sans tracking-tight">
            {isEditorOrAdmin ? 'Editorial Workspace' : 'My Contributions'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {isEditorOrAdmin 
              ? 'Manage, audit, and edit feature stories uploaded by all writers across the editorial desk.' 
              : 'Manage and audit feature stories uploaded under your profile.'}
          </p>
        </div>

        {/* Scope Selector for Editors/Admins */}
        {isEditorOrAdmin && (
          <div className="flex bg-slate-100 p-1 rounded-lg w-fit self-start md:self-center border border-slate-200">
            <button
              onClick={() => setFilterScope('all')}
              className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${
                filterScope === 'all'
                  ? 'bg-white text-[#0F4C81] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              All Writers' Stories
            </button>
            <button
              onClick={() => setFilterScope('mine')}
              className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${
                filterScope === 'mine'
                  ? 'bg-white text-[#0F4C81] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              My Contributions Only
            </button>
          </div>
        )}
      </div>

      {/* Sub-search */}
      <div className="flex gap-3">
        <div className="relative flex-grow">
          <input
            type="text"
            placeholder={isEditorOrAdmin && filterScope === 'all' ? "Search all writers' stories by Title, Theme, or Category..." : "Search my stories by Title, Theme, or Category..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm bg-white text-slate-800 shadow-sm"
          />
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
        </div>
      </div>

      {/* Story grid/list */}
      {filteredMyStories.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-[12px] p-16 text-center shadow-sm">
          <FileText className="h-12 w-12 text-slate-300 stroke-[1.5] mx-auto" />
          <h4 className="text-lg font-bold text-slate-800 mt-4">No stories found</h4>
          <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            {myStories.length === 0 
              ? (isEditorOrAdmin && filterScope === 'all' ? "No stories have been contributed to the platform yet." : "You haven't uploaded any stories yet. Switch to 'Upload Story' tab to contribute!") 
              : "No matches for your current search filter."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMyStories.map((story) => (
            <div 
              key={story.id} 
              className="bg-white border border-slate-200 rounded-[12px] shadow-sm hover:shadow-md transition-all flex flex-col h-full overflow-hidden"
            >
              {/* Header category badge */}
              <div className="p-4 border-b border-slate-100 bg-slate-50/40 flex items-center justify-between">
                <div className="flex flex-wrap gap-1 max-w-[70%]">
                  {story.category && story.category.split(',').map((cat, idx) => (
                    <span key={idx} className="inline-block px-2 py-0.5 text-[10px] font-bold rounded-md bg-blue-50 text-[#0F4C81] uppercase tracking-wider border border-blue-100">
                      {cat.trim()}
                    </span>
                  ))}
                </div>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                  story.status === 'Published' 
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                    : story.status === 'Draft' 
                    ? 'bg-amber-50 text-amber-700 border border-amber-100'
                    : 'bg-slate-100 text-slate-700 border border-slate-200'
                }`}>
                  {story.status}
                </span>
              </div>

              {/* Main info block */}
              <div className="p-5 flex-grow space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">{story.theme}</span>
                <h3 
                  onClick={() => onPreviewStory(story)}
                  className="font-bold text-slate-900 text-base leading-snug hover:text-[#2A7DE1] transition-colors cursor-pointer line-clamp-2"
                >
                  {story.title}
                </h3>
                <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                  {story.blurb ? (
                    <span className="font-semibold text-slate-700 block mb-0.5">{story.blurb}</span>
                  ) : null}
                  {story.description || 'No description provided.'}
                </p>
              </div>

              {/* Upload Date block */}
              <div className="px-5 pb-4 text-[11px] text-slate-400 flex justify-between items-center border-t border-slate-100 pt-3">
                <div className="flex flex-col min-w-0 flex-1 mr-2">
                  <span className="font-semibold text-slate-500 truncate" title={story.authorId === user?.uid ? 'My Upload' : `By ${story.authorName || 'Staff'}`}>
                    {story.authorId === user?.uid ? 'My Upload' : `By ${story.authorName || 'Staff'}`}
                  </span>
                  <span className="text-[10px] text-[#0F4C81] font-bold flex items-center gap-1 mt-0.5">
                    <FileText className="h-3 w-3 text-[#0F4C81]/70" />
                    {story.content ? story.content.trim().split(/\s+/).filter(Boolean).length : 0} words
                  </span>
                </div>
                <span className="flex items-center gap-1 shrink-0">
                  <Calendar className="h-3.5 w-3.5" />
                  {new Date(story.uploadDate).toLocaleDateString()}
                </span>
              </div>

              {/* Controls */}
              <div className="px-5 py-3 bg-slate-50/50 border-t border-slate-100 flex justify-between items-center gap-2">
                <div className="flex gap-1">
                  <button
                    onClick={() => onPreviewStory(story)}
                    title="Preview"
                    className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                  >
                    <Eye className="h-4.5 w-4.5" />
                  </button>

                  <button
                    onClick={() => triggerDownload(story, 'doc')}
                    title="Download Word"
                    className="p-1.5 hover:bg-slate-200 text-blue-600 rounded-lg transition-colors cursor-pointer"
                  >
                    <span className="text-[10px] font-extrabold pr-0.5">W</span>
                    <FileDown className="h-4.5 w-4.5 inline" />
                  </button>

                  <button
                    onClick={() => triggerDownload(story, 'pdf')}
                    title="Download PDF"
                    className="p-1.5 hover:bg-slate-200 text-[#0F4C81] rounded-lg transition-colors cursor-pointer"
                  >
                    <span className="text-[10px] font-extrabold pr-0.5">P</span>
                    <FileDown className="h-4.5 w-4.5 inline" />
                  </button>
                </div>

                <div className="flex gap-1">
                  <button
                    onClick={() => onEditStory(story)}
                    title="Edit Story"
                    className="p-1.5 hover:bg-slate-200 text-amber-600 rounded-lg transition-colors cursor-pointer"
                  >
                    <Edit3 className="h-4.5 w-4.5" />
                  </button>

                  <button
                    onClick={() => {
                      if (window.confirm(`Are you sure you want to delete story "${story.title}"?`)) {
                        onDeleteStory(story.id);
                      }
                    }}
                    title="Delete Story"
                    className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
