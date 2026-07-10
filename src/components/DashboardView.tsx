import React, { useState } from 'react';
import { 
  FileText, 
  Search, 
  FolderHeart
} from 'lucide-react';
import { Story, UserProfile } from '../types';

interface DashboardViewProps {
  stories: Story[];
  user: UserProfile | null;
  onNavigateToTab: (tab: string, query?: string) => void;
  onPreviewStory: (story: Story) => void;
}

export function DashboardView({ 
  stories, 
  user, 
  onNavigateToTab, 
  onPreviewStory 
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Computations
  const totalStoriesCount = stories.length;

  const getTodayStart = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today.getTime();
  };

  const getMonthStart = () => {
    const today = new Date();
    today.setDate(1);
    today.setHours(0, 0, 0, 0);
    return today.getTime();
  };

  const todayStart = getTodayStart();
  const monthStart = getMonthStart();

  const storiesToday = stories.filter(s => {
    const date = new Date(s.uploadDate).getTime();
    return date >= todayStart;
  });

  const storiesThisMonth = stories.filter(s => {
    const date = new Date(s.uploadDate).getTime();
    return date >= monthStart;
  });

  // Category statistics
  const categoryCounts: Record<string, number> = {};
  stories.forEach(s => {
    if (s.category) {
      s.category.split(',').forEach(cat => {
        const trimmed = cat.trim();
        if (trimmed) {
          categoryCounts[trimmed] = (categoryCounts[trimmed] || 0) + 1;
        }
      });
    }
  });

  const topCategories = Object.entries(categoryCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Status statistics
  const publishedStories = stories.filter(s => s.status === 'Published').length;

  // Recent stories (Up to 5)
  const recentStories = [...stories]
    .sort((a, b) => new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime())
    .slice(0, 5);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onNavigateToTab('library', searchQuery);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header section with Greeting and quick search */}
      <div className="md:flex md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 font-sans">
            Hello, {user?.name || 'Writer'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Welcome back to your Editorial workspace. Here is a review of the Story Bank.
          </p>
        </div>
        
        {/* Quick Search */}
        <form onSubmit={handleSearchSubmit} className="mt-4 md:mt-0 flex-shrink-0 w-full md:w-80">
          <div className="relative">
            <input
              type="text"
              placeholder="Search library instantly..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm bg-white shadow-sm transition-all"
            />
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
            <button
              type="submit"
              className="absolute right-2 top-2 px-2.5 py-1 text-xs font-semibold bg-[#0F4C81] text-white hover:bg-[#0F4C81]/90 transition-colors rounded-lg cursor-pointer"
            >
              Go
            </button>
          </div>
        </form>
      </div>

      {/* Statistics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-5 rounded-[12px] border border-slate-200 shadow-sm flex flex-col justify-between h-32">
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-1">Total Stories</p>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold text-slate-800">{totalStoriesCount}</span>
            <span className="text-emerald-500 text-xs font-bold bg-emerald-50 px-2 py-1 rounded">
              {publishedStories} Published
            </span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-[12px] border border-slate-200 shadow-sm flex flex-col justify-between h-32">
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-1">Uploaded Today</p>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold text-slate-800">{storiesToday.length}</span>
            <span className="text-blue-500 text-xs font-bold bg-blue-50 px-2 py-1 rounded">Live</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-[12px] border border-slate-200 shadow-sm flex flex-col justify-between h-32">
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-1">This Month</p>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold text-slate-800">{storiesThisMonth.length}</span>
            <span className="text-slate-500 text-xs font-medium bg-slate-50 px-2 py-1 rounded">Active</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-[12px] border border-slate-200 shadow-sm flex flex-col justify-between h-32">
          <p className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-1">Approve Rate</p>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold text-slate-800">
              {stories.length > 0 ? Math.round((publishedStories / stories.length) * 100) : 0}%
            </span>
            <div className="w-16 bg-slate-100 h-2 rounded-full mb-2">
              <div 
                className="bg-[#0F4C81] h-full rounded-full" 
                style={{ width: `${stories.length > 0 ? Math.round((publishedStories / stories.length) * 100) : 0}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Action & Content Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Story List Section */}
        <div className="lg:col-span-2 flex flex-col bg-white rounded-[12px] border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              Recently Uploaded
              <span className="text-[10px] bg-blue-100 text-[#0F4C81] px-2 py-0.5 rounded-full">New Additions</span>
            </h3>
            <button 
              onClick={() => onNavigateToTab('library')}
              className="text-xs font-bold text-[#0F4C81] hover:underline cursor-pointer"
            >
              View Library
            </button>
          </div>
          <div className="flex-grow overflow-x-auto">
            {recentStories.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <FileText className="h-10 w-10 mx-auto text-slate-300 stroke-[1.5]" />
                <p className="text-sm mt-3 font-medium">No stories in the repository yet</p>
                <button
                  onClick={() => onNavigateToTab('upload')}
                  className="mt-3 px-4 py-2 bg-[#0F4C81] hover:bg-[#0F4C81]/90 text-white rounded-xl text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  Upload Your First Story
                </button>
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500 font-semibold sticky top-0">
                  <tr>
                    <th className="px-6 py-3">Story Title</th>
                    <th className="px-6 py-3">Category</th>
                    <th className="px-6 py-3">Author</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentStories.map((story) => (
                    <tr 
                      key={story.id} 
                      onClick={() => onPreviewStory(story)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <p className="font-bold text-slate-800 hover:text-[#2A7DE1] transition-colors">{story.title}</p>
                        <p className="text-xs text-slate-400 truncate max-w-xs">{story.description}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 bg-blue-50 text-[#0F4C81] rounded-md text-[11px] font-bold">
                          {story.category}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-600 font-medium">
                        {story.authorName}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                          story.status === 'Published' 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                            : story.status === 'Draft' 
                            ? 'bg-amber-50 text-amber-700 border border-amber-100'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}>
                          {story.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-400 text-xs">
                        {new Date(story.uploadDate).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
            <button 
              onClick={() => onNavigateToTab('library')}
              className="text-xs font-bold text-[#0F4C81] hover:underline cursor-pointer"
            >
              View All Stories Library
            </button>
          </div>
        </div>

        {/* Right 1 Column: Spotlight, Top Categories, Status */}
        <div className="flex flex-col gap-6">
          {/* Spotlight Banner */}
          <div className="bg-[#0F4C81] text-white p-6 rounded-[12px] shadow-lg flex flex-col justify-center relative overflow-hidden group">
            <div className="relative z-10">
              <p className="text-white/70 text-xs font-bold uppercase mb-2">Writer's Spotlight</p>
              <h4 className="text-lg font-bold leading-tight mb-4 italic">"Stories move people, but archives keep history alive."</h4>
              <button 
                onClick={() => onNavigateToTab('upload')}
                className="bg-white text-[#0F4C81] px-4 py-2 rounded-lg font-bold text-xs shadow-md cursor-pointer hover:bg-slate-50 transition-colors"
              >
                Upload New Feature
              </button>
            </div>
            {/* Decorative Circle */}
            <div className="absolute -right-8 -bottom-8 w-32 h-32 bg-white/10 rounded-full blur-2xl transition-transform duration-500 group-hover:scale-150"></div>
          </div>

          <div className="bg-white rounded-[12px] border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="font-bold text-slate-800 text-base flex items-center gap-1.5">
              <FolderHeart className="h-5 w-5 text-[#0F4C81]" />
              Top Categories
            </h3>
            
            {topCategories.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No category data available yet.</p>
            ) : (
              <div className="space-y-4">
                {topCategories.map((cat) => {
                  const percentage = stories.length > 0 ? (cat.count / stories.length) * 100 : 0;
                  return (
                    <div key={cat.name} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-700">{cat.name}</span>
                        <span className="text-slate-500">{cat.count} {cat.count === 1 ? 'story' : 'stories'}</span>
                      </div>
                      <div className="h-2 bg-slate-50 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0F4C81]"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-slate-100">
              <div className="p-3 bg-[#2A7DE1]/5 border border-[#2A7DE1]/10 rounded-xl">
                <p className="text-xs font-bold text-[#0F4C81] mb-1 italic">Editorial Suggestion</p>
                <p className="text-xs text-slate-600">Consider tagging articles with key indicators to improve taxonomy relevance.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
