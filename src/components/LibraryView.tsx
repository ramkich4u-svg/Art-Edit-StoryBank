import React, { useState, useMemo } from 'react';
import { 
  Search, 
  SlidersHorizontal, 
  FileDown, 
  Eye, 
  Edit3, 
  Trash2, 
  User, 
  Tag, 
  Layers, 
  Calendar,
  Plus,
  ShieldAlert,
  LayoutGrid,
  Image as ImageIcon,
  List,
  FileText
} from 'lucide-react';
import { Story, UserProfile, Category, Center } from '../types';
import { generateWordHtml } from '../utils/download';

const getCategoryGradient = (category: string) => {
  const gradients: Record<string, string> = {
    Health: 'from-emerald-400 to-teal-600',
    Education: 'from-blue-400 to-indigo-600',
    Business: 'from-slate-700 to-slate-900',
    Technology: 'from-cyan-400 to-blue-600',
    Agriculture: 'from-amber-500 to-emerald-600',
    Environment: 'from-green-400 to-emerald-700',
    Lifestyle: 'from-pink-400 to-rose-500',
    Fashion: 'from-purple-500 to-pink-600',
    'Home Decor': 'from-orange-400 to-amber-600',
    Tourism: 'from-sky-400 to-blue-500',
    'Government Schemes': 'from-indigo-500 to-purple-700',
    Finance: 'from-emerald-500 to-blue-600',
    Sports: 'from-orange-500 to-red-600',
    Entertainment: 'from-purple-400 to-indigo-600',
    Food: 'from-amber-400 to-orange-600',
    Career: 'from-blue-500 to-slate-700',
    Women: 'from-rose-400 to-pink-600',
    Children: 'from-yellow-400 to-amber-500',
    'Senior Citizens': 'from-teal-400 to-indigo-600',
    Others: 'from-slate-400 to-slate-600'
  };
  return gradients[category] || 'from-blue-500 to-indigo-600';
};

interface LibraryViewProps {
  stories: Story[];
  user: UserProfile | null;
  initialSearchQuery?: string;
  onPreviewStory: (story: Story) => void;
  onEditStory: (story: Story) => void;
  onDeleteStory: (id: string) => void;
  addNotification: (message: string, type: 'success' | 'info' | 'warning' | 'error') => void;
  categories: Category[];
  centers: Center[];
  storiesCountByCategory: Record<string, number>;
  onAddCategory: (name: string) => Promise<void>;
  onRemoveCategory: (id: string) => Promise<void>;
  onAddCenter: (name: string) => Promise<void>;
  onRemoveCenter: (id: string) => Promise<void>;
}

export function LibraryView({
  stories,
  user,
  initialSearchQuery = '',
  onPreviewStory,
  onEditStory,
  onDeleteStory,
  addNotification,
  categories,
  centers,
  storiesCountByCategory,
  onAddCategory,
  onRemoveCategory,
  onAddCenter,
  onRemoveCenter
}: LibraryViewProps) {
  const [searchTerm, setSearchTerm] = useState(initialSearchQuery);
  const [showFilters, setShowFilters] = useState(false);
  const [subTab, setSubTab] = useState<'stories' | 'categories' | 'centers'>('stories');
  const [viewMode, setViewMode] = useState<'grid' | 'thumbnail' | 'list'>('list');
  const [newCatName, setNewCatName] = useState('');
  const [newCenterName, setNewCenterName] = useState('');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [isAddingCenter, setIsAddingCenter] = useState(false);

  // Filter states
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedCenter, setSelectedCenter] = useState('All');
  const [selectedTheme, setSelectedTheme] = useState('All');
  const [selectedAuthor, setSelectedAuthor] = useState('All');
  const [selectedYear, setSelectedYear] = useState('All');
  const [selectedDepartment, setSelectedDepartment] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');

  // Sync initialSearchQuery
  React.useEffect(() => {
    if (initialSearchQuery) {
      const lowerQuery = initialSearchQuery.toLowerCase().trim();
      const catExists = categories.some(c => c.name.toLowerCase() === lowerQuery);
      if (catExists) {
        const exactCat = categories.find(c => c.name.toLowerCase() === lowerQuery);
        setSelectedCategory(exactCat?.name || 'All');
        setSearchTerm('');
        setSubTab('stories');
      } else {
        setSearchTerm(initialSearchQuery);
        setSubTab('stories');
      }
    }
  }, [initialSearchQuery, categories]);

  // Sort State
  const [sortBy, setSortBy] = useState<'Newest' | 'Oldest' | 'A-Z' | 'RecentlyUpdated'>('Newest');

  // Dynamic filter lists

  const storiesCountByCenter = React.useMemo(() => {
    const map: Record<string, number> = {};
    stories.forEach(s => {
      if (s.centerName) {
        map[s.centerName] = (map[s.centerName] || 0) + 1;
      }
    });
    return map;
  }, [stories]);

  const availableThemes = useMemo(() => {
    const list = new Set(stories.map(s => s.theme).filter(Boolean));
    return ['All', ...Array.from(list)];
  }, [stories]);

  const availableAuthors = useMemo(() => {
    const list = new Set(stories.map(s => s.authorName).filter(Boolean));
    return ['All', ...Array.from(list)];
  }, [stories]);

  const availableYears = useMemo(() => {
    const list = new Set(stories.map(s => {
      const date = new Date(s.publicationDate || s.uploadDate);
      return isNaN(date.getFullYear()) ? '' : String(date.getFullYear());
    }).filter(Boolean));
    return ['All', ...Array.from(list)];
  }, [stories]);

  const availableDepartments = useMemo(() => {
    const list = new Set(stories.map(s => s.department).filter(Boolean));
    return ['All', ...Array.from(list)];
  }, [stories]);

  const availableStatuses = ['All', 'Published', 'Draft', 'Archived'];

  // Search and filter logic
  const filteredStories = useMemo(() => {
    return stories.filter(story => {
      // Search Box (Matches title, theme, keywords, content, author, department, category)
      const q = searchTerm.toLowerCase().trim();
      const matchSearch = !q || 
        story.title.toLowerCase().includes(q) ||
        story.theme.toLowerCase().includes(q) ||
        story.content.toLowerCase().includes(q) ||
        story.authorName.toLowerCase().includes(q) ||
        story.department.toLowerCase().includes(q) ||
        story.description.toLowerCase().includes(q) ||
        (story.category && story.category.toLowerCase().includes(q)) ||
        story.keywords.some(tag => tag.toLowerCase().includes(q));

      // Match Category
      const matchCategory = selectedCategory === 'All' || 
        (story.category && story.category.split(',').map(c => c.trim()).includes(selectedCategory));
      
      // Match Center
      const matchCenter = selectedCenter === 'All' || story.centerName === selectedCenter;

      // Match Theme
      const matchTheme = selectedTheme === 'All' || story.theme === selectedTheme;

      // Match Author
      const matchAuthor = selectedAuthor === 'All' || story.authorName === selectedAuthor;

      // Match Department
      const matchDept = selectedDepartment === 'All' || story.department === selectedDepartment;

      // Match Status
      const matchStatus = selectedStatus === 'All' || story.status === selectedStatus;

      // Match Year
      const storyYear = String(new Date(story.publicationDate || story.uploadDate).getFullYear());
      const matchYear = selectedYear === 'All' || storyYear === selectedYear;

      return matchSearch && matchCategory && matchCenter && matchTheme && matchAuthor && matchDept && matchStatus && matchYear;
    }).sort((a, b) => {
      if (sortBy === 'Newest') {
        return new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime();
      }
      if (sortBy === 'Oldest') {
        return new Date(a.uploadDate).getTime() - new Date(b.uploadDate).getTime();
      }
      if (sortBy === 'A-Z') {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === 'RecentlyUpdated') {
        return new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime();
      }
      return 0;
    });
  }, [
    stories,
    searchTerm,
    selectedCategory,
    selectedCenter,
    selectedTheme,
    selectedAuthor,
    selectedDepartment,
    selectedStatus,
    selectedYear,
    sortBy
  ]);

  // Download Trigger Helpers
  const triggerDownload = (story: Story, format: 'doc' | 'pdf') => {
    addNotification(`Generating ${format.toUpperCase()} download for "${story.title}"...`, 'info');
    
    setTimeout(() => {
      if (format === 'doc') {
        if (story.wordFileUrl && story.wordFileName) {
          // Real download from base64 upload
          const a = document.createElement('a');
          a.href = story.wordFileUrl;
          a.download = story.wordFileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } else {
          // Dynamic generation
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
          // Real download
          const a = document.createElement('a');
          a.href = story.pdfUrl;
          a.download = story.pdfFileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } else {
          // Dynamic generation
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

  const clearFilters = () => {
    setSelectedCategory('All');
    setSelectedCenter('All');
    setSelectedTheme('All');
    setSelectedAuthor('All');
    setSelectedYear('All');
    setSelectedDepartment('All');
    setSelectedStatus('All');
    setSearchTerm('');
    setSortBy('Newest');
  };

  const handleAddCatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCatName.trim();
    if (!cleanName) return;

    // Check if category already exists (case insensitive)
    const exists = categories.some(cat => cat.name.toLowerCase() === cleanName.toLowerCase());
    if (exists) {
      addNotification('Category already exists.', 'warning');
      return;
    }

    setIsAddingCategory(true);
    try {
      await onAddCategory(cleanName);
      setNewCatName('');
      addNotification(`Category "${cleanName}" added successfully.`, 'success');
    } catch (err: any) {
      addNotification(err.message || 'Error adding category', 'error');
    } finally {
      setIsAddingCategory(false);
    }
  };

  const handleRemoveCatClick = async (cat: Category) => {
    if (cat.isDefault) {
      addNotification('Default categories cannot be deleted.', 'warning');
      return;
    }

    const storyCount = storiesCountByCategory[cat.name] || 0;
    const confirmMessage = storyCount > 0 
      ? `Category "${cat.name}" is currently used by ${storyCount} story/stories. If deleted, these stories will stay, but will lose this category reference. Proceed?`
      : `Are you sure you want to delete category "${cat.name}"?`;

    if (window.confirm(confirmMessage)) {
      try {
        await onRemoveCategory(cat.id);
        addNotification(`Category "${cat.name}" removed.`, 'success');
      } catch (err: any) {
        addNotification(err.message || 'Error removing category', 'error');
      }
    }
  };

  const handleAddCenterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCenterName.trim();
    if (!cleanName) return;

    // Check if center already exists (case insensitive)
    const exists = centers.some(center => center.name.toLowerCase() === cleanName.toLowerCase());
    if (exists) {
      addNotification('Center already exists.', 'warning');
      return;
    }

    setIsAddingCenter(true);
    try {
      await onAddCenter(cleanName);
      setNewCenterName('');
      addNotification(`Center "${cleanName}" added successfully.`, 'success');
    } catch (err: any) {
      addNotification(err.message || 'Error adding center', 'error');
    } finally {
      setIsAddingCenter(false);
    }
  };

  const handleRemoveCenterClick = async (center: Center) => {
    if (center.isDefault) {
      addNotification('Default centers cannot be deleted.', 'warning');
      return;
    }

    const count = storiesCountByCenter[center.name] || 0;
    const confirmMessage = count > 0 
      ? `Center "${center.name}" is currently used by ${count} story/stories. If deleted, these stories will stay, but will lose this center reference. Proceed?`
      : `Are you sure you want to delete center "${center.name}"?`;

    if (window.confirm(confirmMessage)) {
      try {
        await onRemoveCenter(center.id);
        addNotification(`Center "${center.name}" removed.`, 'success');
      } catch (err: any) {
        addNotification(err.message || 'Error removing center', 'error');
      }
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 font-sans tracking-tight">Story Library & Taxonomy</h2>
          <p className="text-sm text-slate-500 mt-1">Browse, filter, and manage archived editorial assets and story classification taxonomy.</p>
        </div>
      </div>

      {/* Unified segment tab control */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setSubTab('stories')}
          className={`px-5 py-3 font-bold text-sm border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            subTab === 'stories'
              ? 'border-[#0F4C81] text-[#0F4C81] font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
          }`}
        >
          <Layers className="h-4.5 w-4.5" />
          <span>All Stories ({filteredStories.length})</span>
        </button>
        <button
          onClick={() => setSubTab('categories')}
          className={`px-5 py-3 font-bold text-sm border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            subTab === 'categories'
              ? 'border-[#0F4C81] text-[#0F4C81] font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
          }`}
        >
          <Tag className="h-4.5 w-4.5" />
          <span>Categories & Taxonomy ({categories.length})</span>
        </button>
        <button
          onClick={() => setSubTab('centers')}
          className={`px-5 py-3 font-bold text-sm border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
            subTab === 'centers'
              ? 'border-[#0F4C81] text-[#0F4C81] font-extrabold'
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
          }`}
        >
          <SlidersHorizontal className="h-4.5 w-4.5" />
          <span>Centers & Publications ({centers ? centers.length : 0})</span>
        </button>
      </div>

      {subTab === 'categories' ? (
        <div className="space-y-6 animate-fade-in">
          {/* Admin category creation panel */}
          {user?.role === 'Admin' && (
            <div className="bg-slate-900 p-6 rounded-[12px] text-white shadow-sm border border-slate-800 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-[#2A7DE1]" />
                <h3 className="font-bold text-base">Admin Classification Console</h3>
              </div>
              <p className="text-xs text-slate-300">
                Create custom taxonomy classes for feature stories. Default core editorial categories are permanently retained.
              </p>
              
              <form onSubmit={handleAddCatSubmit} className="flex gap-3 max-w-md">
                <input
                  type="text"
                  required
                  disabled={isAddingCategory}
                  placeholder="e.g., Space Exploration, Fintech"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-grow px-4 py-2 text-sm rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] placeholder-slate-400"
                />
                <button
                  type="submit"
                  disabled={isAddingCategory}
                  className="px-5 py-2 bg-[#0F4C81] hover:bg-[#0F4C81]/90 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add Class
                </button>
              </form>
            </div>
          )}

          {/* Categories Bento Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {categories.map((cat) => {
              const count = storiesCountByCategory[cat.name] || 0;
              return (
                <div
                  key={cat.id}
                  className="bg-white border border-slate-200 p-5 rounded-[12px] shadow-sm hover:shadow-md transition-all flex items-center justify-between group"
                >
                  <div 
                    onClick={() => {
                      setSelectedCategory(cat.name);
                      setSubTab('stories');
                    }}
                    className="cursor-pointer min-w-0 pr-4 flex-grow"
                  >
                    <div className="flex items-center gap-2">
                      <Tag className="h-4 w-4 text-[#0F4C81] flex-shrink-0" />
                      <h4 className="font-bold text-slate-900 text-sm truncate group-hover:text-[#2A7DE1] transition-colors">
                        {cat.name}
                      </h4>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium block mt-1">
                      {count} {count === 1 ? 'story archived' : 'stories archived'}
                    </span>
                  </div>

                  <div className="flex-shrink-0 flex items-center gap-1">
                    {user?.role === 'Admin' && !cat.isDefault && (
                      <button
                        onClick={() => handleRemoveCatClick(cat)}
                        className="p-1.5 hover:bg-rose-50 text-slate-300 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                        title="Delete Category"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    
                    <button
                      onClick={() => {
                        setSelectedCategory(cat.name);
                        setSubTab('stories');
                      }}
                      className="p-1.5 hover:bg-slate-50 text-slate-400 group-hover:text-[#2A7DE1] rounded-lg transition-all cursor-pointer"
                      title="Explore stories in this category"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : subTab === 'centers' ? (
        <div className="space-y-6 animate-fade-in">
          {/* Admin center creation panel */}
          {user?.role === 'Admin' && (
            <div className="bg-slate-900 p-6 rounded-[12px] text-white shadow-sm border border-slate-800 space-y-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-[#2A7DE1]" />
                <h3 className="font-bold text-base">Admin Centers & Publication Console</h3>
              </div>
              <p className="text-xs text-slate-300">
                Configure additional publication centers or edition names (e.g. Times of India regional desks). Default core publications are permanently retained.
              </p>
              
              <form onSubmit={handleAddCenterSubmit} className="flex gap-3 max-w-md">
                <input
                  type="text"
                  required
                  disabled={isAddingCenter}
                  placeholder="e.g., Hyderabad"
                  value={newCenterName}
                  onChange={(e) => setNewCenterName(e.target.value)}
                  className="flex-grow px-4 py-2 text-sm rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] placeholder-slate-400"
                />
                <button
                  type="submit"
                  disabled={isAddingCenter}
                  className="px-5 py-2 bg-[#0F4C81] hover:bg-[#0F4C81]/90 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add Center
                </button>
              </form>
            </div>
          )}

          {/* Centers Bento Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {centers && centers.map((center) => {
              const count = storiesCountByCenter[center.name] || 0;
              return (
                <div
                  key={center.id}
                  className="bg-white border border-slate-200 p-5 rounded-[12px] shadow-sm hover:shadow-md transition-all flex items-center justify-between group"
                >
                  <div 
                    onClick={() => {
                      setSelectedCenter(center.name);
                      setSubTab('stories');
                    }}
                    className="cursor-pointer min-w-0 pr-4 flex-grow"
                  >
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-[#0F4C81] flex-shrink-0" />
                      <h4 className="font-bold text-slate-900 text-sm truncate group-hover:text-[#2A7DE1] transition-colors">
                        {center.name}
                      </h4>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium block mt-1">
                      {count} {count === 1 ? 'story archived' : 'stories archived'}
                    </span>
                  </div>

                  <div className="flex-shrink-0 flex items-center gap-1">
                    {user?.role === 'Admin' && !center.isDefault && (
                      <button
                        onClick={() => handleRemoveCenterClick(center)}
                        className="p-1.5 hover:bg-rose-50 text-slate-300 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                        title="Delete Center"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    
                    <button
                      onClick={() => {
                        setSelectedCenter(center.name);
                        setSubTab('stories');
                      }}
                      className="p-1.5 hover:bg-slate-50 text-slate-400 group-hover:text-[#2A7DE1] rounded-lg transition-all cursor-pointer"
                      title="Explore stories in this center"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Modern Search Rail and Filter toggler */}
          <div className="bg-white border border-slate-200 p-4 rounded-[12px] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-grow">
                <input
                  type="text"
                  placeholder="Search by Title, Theme, Keywords, Author, or Content..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm bg-white text-slate-800 transition-all"
                />
                <Search className="absolute left-4 top-3.5 h-4.5 w-4.5 text-slate-400" />
              </div>
              
              <div className="flex gap-2 items-center flex-wrap sm:flex-nowrap">
                {/* View Switcher */}
                <div className="flex items-center border border-slate-200 rounded-lg p-0.5 bg-slate-50">
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`p-2 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                      viewMode === 'grid'
                        ? 'bg-white text-[#0F4C81] shadow-xs font-bold'
                        : 'text-slate-400 hover:text-slate-600'
                    }`}
                    title="Grid View"
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setViewMode('thumbnail')}
                    className={`p-2 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                      viewMode === 'thumbnail'
                        ? 'bg-white text-[#0F4C81] shadow-xs font-bold'
                        : 'text-slate-400 hover:text-slate-600'
                    }`}
                    title="Thumbnail View"
                  >
                    <ImageIcon className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`p-2 rounded-md transition-all cursor-pointer flex items-center justify-center ${
                      viewMode === 'list'
                        ? 'bg-white text-[#0F4C81] shadow-xs font-bold'
                        : 'text-slate-400 hover:text-slate-600'
                    }`}
                    title="List View"
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>

                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`px-4 py-3 border rounded-lg text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                    showFilters || selectedCategory !== 'All' || selectedCenter !== 'All' || selectedTheme !== 'All' || selectedAuthor !== 'All' || selectedYear !== 'All' || selectedDepartment !== 'All' || selectedStatus !== 'All'
                      ? 'bg-blue-50 border-blue-200 text-[#0F4C81]' 
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <SlidersHorizontal className="h-4.5 w-4.5" />
                  <span>Filters</span>
                </button>

                <div className="relative min-w-36 flex-grow sm:flex-grow-0">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="w-full px-3 py-3 rounded-lg border border-slate-200 text-sm bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20"
                  >
                    <option value="Newest">Newest first</option>
                    <option value="Oldest">Oldest first</option>
                    <option value="A-Z">A - Z</option>
                    <option value="RecentlyUpdated">Recently updated</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Expandable Advanced Filters */}
            {(showFilters) && (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 pt-3 border-t border-slate-100 animate-slide-down">
                {/* Category */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Category</span>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-700 focus:outline-none"
                  >
                    <option value="All">All Categories</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                {/* Center */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Center</span>
                  <select
                    value={selectedCenter}
                    onChange={(e) => setSelectedCenter(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-700 focus:outline-none"
                  >
                    <option value="All">All Centers</option>
                    {centers && centers.map(center => (
                      <option key={center.id} value={center.name}>{center.name}</option>
                    ))}
                  </select>
                </div>

                {/* Theme */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Theme</span>
                  <select
                    value={selectedTheme}
                    onChange={(e) => setSelectedTheme(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-700 focus:outline-none"
                  >
                    {availableThemes.map(theme => (
                      <option key={theme} value={theme}>{theme}</option>
                    ))}
                  </select>
                </div>

                {/* Author */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Author</span>
                  <select
                    value={selectedAuthor}
                    onChange={(e) => setSelectedAuthor(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-700 focus:outline-none"
                  >
                    {availableAuthors.map(auth => (
                      <option key={auth} value={auth}>{auth}</option>
                    ))}
                  </select>
                </div>

                {/* Year */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Year</span>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-700 focus:outline-none"
                  >
                    {availableYears.map(yr => (
                      <option key={yr} value={yr}>{yr}</option>
                    ))}
                  </select>
                </div>

                {/* Department */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Department</span>
                  <select
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-700 focus:outline-none"
                  >
                    {availableDepartments.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>

                {/* Status */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Status</span>
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-700 focus:outline-none"
                  >
                    {availableStatuses.map(st => (
                      <option key={st} value={st}>{st === 'All' ? 'All Statuses' : st}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Active badges */}
            {(selectedCategory !== 'All' || selectedCenter !== 'All' || selectedTheme !== 'All' || selectedAuthor !== 'All' || selectedYear !== 'All' || selectedDepartment !== 'All' || selectedStatus !== 'All' || searchTerm) && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-slate-500 font-medium">
                  Found <strong className="text-slate-900">{filteredStories.length}</strong> matching stories
                </span>
                <button
                  onClick={clearFilters}
                  className="text-xs font-bold text-rose-500 hover:text-rose-600 hover:underline cursor-pointer"
                >
                  Clear all filters
                </button>
              </div>
            )}
          </div>

          {/* Stories Card Grid */}
          {filteredStories.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-[12px] p-16 text-center shadow-sm">
              <Layers className="h-12 w-12 text-slate-300 stroke-[1.5] mx-auto" />
              <h4 className="text-lg font-bold text-slate-800 mt-4">No stories found</h4>
              <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">Try refining your search terms or adjustments to filters to view other stories.</p>
              <button
                onClick={clearFilters}
                className="mt-4 px-4 py-2 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : viewMode === 'thumbnail' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
              {filteredStories.map((story) => {
                const isOwner = user?.uid === story.authorId;
                const isAdmin = user?.role === 'Admin';
                const isEditor = user?.role === 'Editor';
                const canEdit = isOwner || isEditor || isAdmin;
                const canDelete = isOwner || isEditor || isAdmin;
                
                const hasImage = story.images && story.images.length > 0;
                
                return (
                  <div 
                    key={story.id} 
                    className="group bg-white border border-slate-200 rounded-[12px] shadow-sm hover:shadow-md transition-all flex flex-col h-full overflow-hidden hover:-translate-y-0.5 duration-200"
                  >
                    {/* Visual Cover / Image Container */}
                    <div className="relative h-48 w-full bg-slate-100 overflow-hidden border-b border-slate-100 flex-shrink-0">
                      {/* Floating badging */}
                      <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1 max-w-[70%]">
                        {story.category && story.category.split(',').map((cat, idx) => (
                          <span key={idx} className="inline-block px-2 py-0.5 text-[9px] font-bold rounded-md bg-white/95 text-[#0F4C81] uppercase tracking-wider border border-slate-200 shadow-sm backdrop-blur-xs">
                            {cat.trim()}
                          </span>
                        ))}
                      </div>
                      <div className="absolute top-3 right-3 z-10">
                        <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full shadow-sm backdrop-blur-xs ${
                          story.status === 'Published' 
                            ? 'bg-emerald-500 text-white border border-emerald-600/10' 
                            : story.status === 'Draft' 
                            ? 'bg-amber-500 text-white border border-amber-600/10'
                            : 'bg-slate-600 text-white border border-slate-700/10'
                        }`}>
                          {story.status}
                        </span>
                      </div>

                      {hasImage ? (
                        <img 
                          src={story.images?.[0]} 
                          alt={story.title} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className={`w-full h-full bg-gradient-to-br ${getCategoryGradient(story.category ? story.category.split(',')[0].trim() : '')} flex flex-col justify-between p-4 relative overflow-hidden group-hover:scale-105 transition-transform duration-500`}>
                          {/* Decorative subtle background pattern */}
                          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.15)_0%,transparent_60%)] pointer-events-none" />
                          <div className="absolute -right-10 -bottom-10 w-32 h-32 rounded-full bg-white/10" />
                          
                          <div className="mt-auto">
                            <p className="text-[10px] font-semibold tracking-wider text-white/80 uppercase">
                              {story.theme || 'EDITORIAL TOPIC'}
                            </p>
                            <p className="text-xs text-white/55 font-mono mt-0.5">
                              Archived Document
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Card Content Body */}
                    <div className="p-5 flex-grow flex flex-col justify-between space-y-3">
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">{story.theme}</span>
                        <h3 
                          onClick={() => onPreviewStory(story)}
                          className="font-bold text-slate-900 text-sm hover:text-[#2A7DE1] transition-colors cursor-pointer line-clamp-2"
                        >
                          {story.title}
                        </h3>
                        <p className="text-slate-500 text-xs line-clamp-2 leading-relaxed">
                          {story.blurb || story.description || 'No description provided.'}
                        </p>
                      </div>

                      {/* Keywords tag cloud */}
                      {story.keywords && story.keywords.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {story.keywords.slice(0, 2).map((tag, i) => (
                            <span key={i} className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                              #{tag}
                            </span>
                          ))}
                          {story.keywords.length > 2 && (
                            <span className="text-[10px] font-semibold text-slate-400 pl-1">
                              +{story.keywords.length - 2} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Meta footer row */}
                    <div className="px-5 pb-3 text-[11px] text-slate-400 flex justify-between items-center border-t border-slate-100 pt-2.5">
                      <div className="flex flex-col min-w-0">
                        <span className="flex items-center gap-1 font-medium text-slate-500 truncate">
                          <User className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
                          {story.authorName}
                        </span>
                        {story.centerName && (
                          <span className="text-[10px] font-bold text-blue-600 mt-0.5 truncate">
                            {story.centerName}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-end flex-shrink-0 text-right">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {new Date(story.publicationDate || story.uploadDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-[#0F4C81] font-bold mt-0.5">
                          <FileText className="h-3.5 w-3.5 text-[#0F4C81]/70" />
                          {story.content ? story.content.trim().split(/\s+/).filter(Boolean).length : 0} words
                        </span>
                        {story.editedBy && (
                          <span className="flex items-center gap-1 text-[10px] text-amber-600 font-semibold mt-0.5" title={`Updated on ${story.editedOn ? new Date(story.editedOn).toLocaleDateString() : ''}`}>
                            <Edit3 className="h-3.5 w-3.5" />
                            Edited by {story.editedBy}
                          </span>
                        )}
                      </div>
                      
                    </div>

                    {/* Action panel button row */}
                    <div className="px-5 py-3 bg-slate-50/50 border-t border-slate-100 flex gap-1 justify-between items-center flex-shrink-0">
                      <div className="flex gap-1">
                        <button
                          onClick={() => onPreviewStory(story)}
                          title="Preview Story"
                          className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="h-4.5 w-4.5" />
                        </button>

                        {/* Word download */}
                        <button
                          onClick={() => triggerDownload(story, 'doc')}
                          title="Download DOCX File"
                          className="p-1.5 hover:bg-slate-200 text-blue-600 rounded-lg transition-colors cursor-pointer"
                        >
                          <span className="text-[10px] font-extrabold pr-0.5">W</span>
                          <FileDown className="h-4.5 w-4.5 inline" />
                        </button>

                        {/* PDF download */}
                        <button
                          onClick={() => triggerDownload(story, 'pdf')}
                          title="Download PDF File"
                          className="p-1.5 hover:bg-slate-200 text-[#0F4C81] rounded-lg transition-colors cursor-pointer"
                        >
                          <span className="text-[10px] font-extrabold pr-0.5">P</span>
                          <FileDown className="h-4.5 w-4.5 inline" />
                        </button>
                      </div>

                      <div className="flex gap-1">
                        {/* Edit button */}
                        {canEdit && (
                          <button
                            onClick={() => onEditStory(story)}
                            title="Edit Story"
                            className="p-1.5 hover:bg-slate-200 text-amber-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit3 className="h-4.5 w-4.5" />
                          </button>
                        )}

                        {/* Delete button (Owner, Editor, or Admin) */}
                        {canDelete && (
                          <button
                            onClick={() => {
                              if (window.confirm(`Are you sure you want to permanently delete story "${story.title}"?`)) {
                                onDeleteStory(story.id);
                              }
                            }}
                            title={isOwner ? "Delete Story" : isEditor ? "Delete Story (Editor)" : "Delete Story (Admin)"}
                            className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4.5 w-4.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : viewMode === 'list' ? (
            <div className="flex flex-col gap-4 animate-fade-in">
              {filteredStories.map((story) => {
                const isOwner = user?.uid === story.authorId;
                const isAdmin = user?.role === 'Admin';
                const isEditor = user?.role === 'Editor';
                const canEdit = isOwner || isEditor || isAdmin;
                const canDelete = isOwner || isEditor || isAdmin;

                return (
                  <div 
                    key={story.id} 
                    className="group bg-white border border-slate-200 rounded-[12px] p-4 shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 duration-150"
                  >
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      {/* Left Thumbnail/Icon indicator */}
                      <div className="h-14 w-14 rounded-lg bg-slate-50 flex-shrink-0 flex items-center justify-center overflow-hidden border border-slate-100 self-center">
                        {story.images && story.images.length > 0 ? (
                          <img 
                            src={story.images[0]} 
                            alt="" 
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" 
                            referrerPolicy="no-referrer" 
                          />
                        ) : (
                          <div className={`h-full w-full bg-gradient-to-br ${getCategoryGradient(story.category ? story.category.split(',')[0].trim() : '')} flex items-center justify-center relative`}>
                            <span className="text-[10px] font-extrabold text-white/90 font-mono">
                              {(story.category ? story.category.split(',')[0].trim() : '').slice(0, 3).toUpperCase()}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Info Container */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex flex-wrap gap-1">
                            {story.category && story.category.split(',').map((cat, idx) => (
                              <span key={idx} className="inline-block px-2 py-0.5 text-[9px] font-bold rounded-md bg-blue-50 text-[#0F4C81] uppercase tracking-wider border border-blue-100">
                                {cat.trim()}
                              </span>
                            ))}
                          </div>
                          {story.theme && (
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide truncate max-w-40">
                              {story.theme}
                            </span>
                          )}
                          <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${
                            story.status === 'Published' 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                              : story.status === 'Draft' 
                              ? 'bg-amber-50 text-amber-700 border border-amber-100'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}>
                            {story.status}
                          </span>
                        </div>

                        <h3 
                          onClick={() => onPreviewStory(story)}
                          className="font-bold text-slate-900 text-sm md:text-base hover:text-[#2A7DE1] transition-colors cursor-pointer truncate"
                          title={story.title}
                        >
                          {story.title}
                        </h3>

                        <p className="text-slate-500 text-xs line-clamp-1 leading-relaxed">
                          {story.blurb ? (
                            <span className="font-semibold text-slate-700 mr-1">{story.blurb} —</span>
                          ) : null}
                          {story.description || 'No description provided.'}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 pt-0.5">
                          <span className="flex items-center gap-1 font-medium text-slate-500 truncate max-w-36">
                            <User className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
                            {story.authorName}
                          </span>
                          {story.centerName && (
                            <>
                              <span className="hidden sm:inline text-slate-300">•</span>
                              <span className="font-bold text-blue-600">
                                {story.centerName}
                              </span>
                            </>
                          )}
                          <span className="hidden sm:inline text-slate-300">•</span>
                          <span className="flex items-center gap-1 flex-shrink-0">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {new Date(story.publicationDate || story.uploadDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                          <span className="hidden sm:inline text-slate-300">•</span>
                          <span className="flex items-center gap-1 flex-shrink-0 text-[#0F4C81] font-bold">
                            <FileText className="h-3.5 w-3.5 text-[#0F4C81]/70" />
                            {story.content ? story.content.trim().split(/\s+/).filter(Boolean).length : 0} words
                          </span>

                          {story.editedBy && (
                            <>
                              <span className="hidden sm:inline text-slate-300">•</span>
                              <span className="flex items-center gap-1 flex-shrink-0 text-amber-600 font-semibold" title={`Updated on ${story.editedOn ? new Date(story.editedOn).toLocaleDateString() : ''}`}>
                                <Edit3 className="h-3.5 w-3.5" />
                                Edited by {story.editedBy}
                              </span>
                            </>
                          )}

                          {story.keywords && story.keywords.length > 0 && (
                            <>
                              <span className="hidden sm:inline text-slate-300">•</span>
                              <div className="flex gap-1 items-center overflow-hidden max-w-[200px] sm:max-w-xs md:max-w-sm truncate">
                                {story.keywords.slice(0, 3).map((tag, i) => (
                                  <span key={i} className="text-[10px] text-slate-400">
                                    #{tag}
                                  </span>
                                ))}
                                {story.keywords.length > 3 && (
                                  <span className="text-[10px] text-slate-400">
                                    +{story.keywords.length - 3} more
                                  </span>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right column: Action buttons */}
                    <div className="flex items-center justify-end gap-1.5 border-t md:border-t-0 border-slate-100 pt-2 md:pt-0 pl-14 md:pl-0 flex-shrink-0">
                      <button
                        onClick={() => onPreviewStory(story)}
                        title="Preview Story"
                        className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                      >
                        <Eye className="h-4.5 w-4.5" />
                      </button>

                      {/* Word download */}
                      <button
                        onClick={() => triggerDownload(story, 'doc')}
                        title="Download DOCX File"
                        className="p-1.5 hover:bg-slate-200 text-blue-600 rounded-lg transition-colors cursor-pointer"
                      >
                        <span className="text-[10px] font-extrabold pr-0.5">W</span>
                        <FileDown className="h-4.5 w-4.5 inline" />
                      </button>

                      {/* PDF download */}
                      <button
                        onClick={() => triggerDownload(story, 'pdf')}
                        title="Download PDF File"
                        className="p-1.5 hover:bg-slate-200 text-[#0F4C81] rounded-lg transition-colors cursor-pointer"
                      >
                        <span className="text-[10px] font-extrabold pr-0.5">P</span>
                        <FileDown className="h-4.5 w-4.5 inline" />
                      </button>

                      <div className="h-5 w-[1px] bg-slate-200 mx-1 hidden md:block" />

                      {canEdit && (
                        <button
                          onClick={() => onEditStory(story)}
                          title="Edit Story"
                          className="p-1.5 hover:bg-slate-200 text-amber-600 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="h-4.5 w-4.5" />
                        </button>
                      )}

                      {canDelete && (
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to permanently delete story "${story.title}"?`)) {
                              onDeleteStory(story.id);
                            }
                          }}
                          title={isOwner ? "Delete Story" : isEditor ? "Delete Story (Editor)" : "Delete Story (Admin)"}
                          className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4.5 w-4.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
              {filteredStories.map((story) => {
                const isOwner = user?.uid === story.authorId;
                const isAdmin = user?.role === 'Admin';
                const isEditor = user?.role === 'Editor';
                const canEdit = isOwner || isEditor || isAdmin;
                const canDelete = isOwner || isEditor || isAdmin;
                
                return (
                  <div 
                    key={story.id} 
                    className="group bg-white border border-slate-200 rounded-[12px] shadow-sm hover:shadow-md transition-all flex flex-col h-full overflow-hidden hover:-translate-y-0.5 duration-200"
                  >
                    {/* Header Tag / Meta block */}
                    <div className="p-5 border-b border-slate-100 bg-slate-50/40 flex items-center justify-between">
                      <div className="flex flex-wrap gap-1 max-w-[70%]">
                        {story.category && story.category.split(',').map((cat, idx) => (
                          <span key={idx} className="inline-block px-2 py-0.5 text-[9px] font-bold rounded-md bg-blue-50 text-[#0F4C81] uppercase tracking-wider border border-blue-100">
                            {cat.trim()}
                          </span>
                        ))}
                      </div>
                      <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${
                        story.status === 'Published' 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                          : story.status === 'Draft' 
                          ? 'bg-amber-50 text-amber-700 border border-amber-100'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {story.status}
                      </span>
                    </div>

                    {/* Card Content Body */}
                    <div className="p-5 flex-grow space-y-3">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">{story.theme}</span>
                        <h3 
                          onClick={() => onPreviewStory(story)}
                          className="font-bold text-slate-900 text-base mt-1 line-clamp-2 hover:text-[#2A7DE1] transition-colors cursor-pointer"
                        >
                          {story.title}
                        </h3>
                      </div>

                      <p className="text-slate-500 text-xs line-clamp-3 leading-relaxed">
                        {story.blurb ? (
                          <span className="font-semibold text-slate-700 block mb-1">{story.blurb}</span>
                        ) : null}
                        {story.description || 'No description provided.'}
                      </p>

                      {/* Keywords tag cloud */}
                      {story.keywords && story.keywords.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {story.keywords.slice(0, 3).map((tag, i) => (
                            <span key={i} className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                              #{tag}
                            </span>
                          ))}
                          {story.keywords.length > 3 && (
                            <span className="text-[10px] font-semibold text-slate-400 pl-1">
                              +{story.keywords.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Meta footer row */}
                    <div className="px-5 pb-4 text-[11px] text-slate-400 flex justify-between items-center border-t border-slate-100 pt-3">
                      <div className="flex flex-col min-w-0">
                        <span className="flex items-center gap-1 font-medium text-slate-500 truncate">
                          <User className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
                          {story.authorName}
                        </span>
                        {story.centerName && (
                          <span className="text-[10px] font-bold text-blue-600 mt-0.5 truncate">
                            {story.centerName}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-end flex-shrink-0 text-right">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {new Date(story.publicationDate || story.uploadDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-[#0F4C81] font-bold mt-0.5">
                          <FileText className="h-3.5 w-3.5 text-[#0F4C81]/70" />
                          {story.content ? story.content.trim().split(/\s+/).filter(Boolean).length : 0} words
                        </span>
                        {story.editedBy && (
                          <span className="flex items-center gap-1 text-[10px] text-amber-600 font-semibold mt-0.5" title={`Updated on ${story.editedOn ? new Date(story.editedOn).toLocaleDateString() : ''}`}>
                            <Edit3 className="h-3.5 w-3.5" />
                            Edited by {story.editedBy}
                          </span>
                        )}
                      </div>
                      
                    </div>

                    {/* Action panel button row */}
                    <div className="px-5 py-3.5 bg-slate-50/50 border-t border-slate-100 flex gap-1 justify-between items-center">
                      <div className="flex gap-1">
                        <button
                          onClick={() => onPreviewStory(story)}
                          title="Preview Story"
                          className="p-1.5 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="h-4.5 w-4.5" />
                        </button>

                        {/* Word download */}
                        <button
                          onClick={() => triggerDownload(story, 'doc')}
                          title="Download DOCX File"
                          className="p-1.5 hover:bg-slate-200 text-blue-600 rounded-lg transition-colors cursor-pointer"
                        >
                          <span className="text-[10px] font-extrabold pr-0.5">W</span>
                          <FileDown className="h-4.5 w-4.5 inline" />
                        </button>

                        {/* PDF download */}
                        <button
                          onClick={() => triggerDownload(story, 'pdf')}
                          title="Download PDF File"
                          className="p-1.5 hover:bg-slate-200 text-[#0F4C81] rounded-lg transition-colors cursor-pointer"
                        >
                          <span className="text-[10px] font-extrabold pr-0.5">P</span>
                          <FileDown className="h-4.5 w-4.5 inline" />
                        </button>
                      </div>

                      <div className="flex gap-1">
                        {/* Edit button */}
                        {canEdit && (
                          <button
                            onClick={() => onEditStory(story)}
                            title="Edit Story"
                            className="p-1.5 hover:bg-slate-200 text-amber-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit3 className="h-4.5 w-4.5" />
                          </button>
                        )}

                        {/* Delete button (Owner, Editor, or Admin) */}
                        {canDelete && (
                          <button
                            onClick={() => {
                              if (window.confirm(`Are you sure you want to permanently delete story "${story.title}"?`)) {
                                onDeleteStory(story.id);
                              }
                            }}
                            title={isOwner ? "Delete Story" : isEditor ? "Delete Story (Editor)" : "Delete Story (Admin)"}
                            className="p-1.5 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4.5 w-4.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
