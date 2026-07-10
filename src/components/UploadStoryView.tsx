import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  FileText, 
  Image as ImageIcon, 
  X, 
  RefreshCw, 
  AlertTriangle,
  ChevronDown,
  Check,
  Search
} from 'lucide-react';
import { Story, UserProfile, Category, StoryStatus, Center } from '../types';
import { compressImage } from '../utils/compressor';

interface UploadStoryViewProps {
  user: UserProfile | null;
  existingStories: Story[];
  editingStory: Story | null;
  centers: Center[];
  categories: Category[];
  onSaveStory: (storyData: Omit<Story, 'id' | 'authorId' | 'authorName' | 'uploadDate' | 'lastModified'> & { id?: string }) => Promise<void>;
  onCancelEdit?: () => void;
  addNotification: (message: string, type: 'success' | 'info' | 'warning' | 'error') => void;
}

export function UploadStoryView({
  user,
  existingStories,
  editingStory,
  centers,
  categories,
  onSaveStory,
  onCancelEdit,
  addNotification
}: UploadStoryViewProps) {
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  const [centerName, setCenterName] = useState('');
  const [intro, setIntro] = useState('');
  const [blurb, setBlurb] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [department, setDepartment] = useState('');
  const [pubDate, setPubDate] = useState('');
  const [status, setStatus] = useState<StoryStatus>('Draft');

  // File states (Base64 data + file names)
  const [images, setImages] = useState<Array<{ name: string; data: string }>>([]);

  // AI loading and warnings
  const [aiLoading, setAiLoading] = useState(false);
  const [similarityWarning, setSimilarityWarning] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Populate form if editing
  useEffect(() => {
    if (editingStory) {
      setTitle(editingStory.title);
      setTheme(editingStory.theme);
      if (editingStory.category) {
        setSelectedCategories(editingStory.category.split(',').map(c => c.trim()).filter(Boolean));
      } else {
        setSelectedCategories([]);
      }
      setCategorySearch('');
      setCenterName(editingStory.centerName || '');
      setIntro(editingStory.intro || '');
      setBlurb(editingStory.blurb || '');
      setKeywordsInput(editingStory.keywords.join(', '));
      setDescription(editingStory.description);
      setContent(editingStory.content);
      setDepartment(editingStory.department);
      setPubDate(editingStory.publicationDate || '');
      setStatus(editingStory.status);
      
      if (editingStory.images) {
        setImages(editingStory.images.map((img, i) => ({ name: `Image ${i + 1}`, data: img })));
      } else {
        setImages([]);
      }
    } else {
      resetForm();
    }
  }, [editingStory]);

  // Close category dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target as Node)) {
        setIsCategoryDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Set default department from user profile
  useEffect(() => {
    if (user && !editingStory) {
      setDepartment(user.department || '');
    }
  }, [user, editingStory]);

  const resetForm = () => {
    setTitle('');
    setTheme('');
    setSelectedCategories([]);
    setCategorySearch('');
    setCenterName('');
    setIntro('');
    setBlurb('');
    setKeywordsInput('');
    setDescription('');
    setContent('');
    setDepartment(user?.department || '');
    setPubDate(new Date().toISOString().split('T')[0]);
    setStatus('Draft');
    setImages([]);
    setSimilarityWarning('');
  };

  // FileReader as Base64 helpers with client-side image compression
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressedBase64 = await compressImage(file);
      setImages(prev => [...prev, { name: file.name, data: compressedBase64 }]);
      addNotification(`Image "${file.name}" compressed and attached successfully.`, 'info');
    } catch (err: any) {
      console.error("Compression error:", err);
      addNotification("Could not compress and attach image.", "error");
    }
  };

  const removeFile = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx));
  };

  // Trigger Gemini AI metadata assistant
  const handleAiAnalyze = async () => {
    if (!title || !content) {
      addNotification('Please enter a Story Title and Story Content first so Gemini AI can analyze it.', 'warning');
      return;
    }

    setAiLoading(true);
    setSimilarityWarning('');
    try {
      // Map existing stories for similarity detection
      const testList = existingStories
        .filter(s => s.id !== editingStory?.id)
        .map(s => ({ id: s.id, title: s.title, description: s.description }));

      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          existingStories: testList
        })
      });

      const data = await response.json();
      if (data.success) {
        if (data.summary) setDescription(data.summary);
        if (data.keywords && data.keywords.length > 0) setKeywordsInput(data.keywords.join(', '));
        if (data.suggestedCategory) {
          const sug = data.suggestedCategory.trim();
          if (sug) {
            setSelectedCategories(prev => {
              if (prev.includes(sug)) return prev;
              return [...prev, sug];
            });
          }
        }
        if (data.similarityWarning) {
          setSimilarityWarning(data.similarityWarning);
          addNotification('AI Alert: A similar story was detected in the archive.', 'warning');
        } else {
          addNotification('AI suggestions generated successfully!', 'success');
        }
      } else {
        addNotification(data.error || 'Failed to fetch AI analysis.', 'error');
      }
    } catch (err) {
      console.error(err);
      addNotification('Failed to connect to the Gemini AI API.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  // Handle Form Submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !theme.trim() || selectedCategories.length === 0 || !centerName || !content.trim()) {
      addNotification('Please fill in all mandatory fields (*)', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const keywordsArray = keywordsInput
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);

      const storyPayload = {
        title: title.trim(),
        theme: theme.trim(),
        category: selectedCategories.join(', '),
        centerName,
        intro: intro.trim(),
        blurb: blurb.trim(),
        keywords: keywordsArray,
        description: description.trim() || title.trim(),
        content: content.trim(),
        department: department.trim() || 'Editorial',
        publicationDate: pubDate,
        status,
        wordFileUrl: '',
        wordFileName: '',
        pdfUrl: '',
        pdfFileName: '',
        images: images.map(img => img.data),
        ...(editingStory?.id ? { id: editingStory.id } : {})
      };

      await onSaveStory(storyPayload);
      resetForm();
    } catch (err: any) {
      console.error(err);
      addNotification(err.message || 'Error saving story.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 max-w-4xl mx-auto animate-fade-in space-y-8">
      <div className="flex items-center justify-between border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 font-sans tracking-tight">
            {editingStory ? 'Edit Story' : 'Upload Feature Story'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {editingStory 
              ? `Modifying "${editingStory.title}"` 
              : 'Add a new feature, report, or editorial story to the archives.'}
          </p>
        </div>
        {editingStory && onCancelEdit && (
          <button
            onClick={onCancelEdit}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition-all"
          >
            Cancel Editing
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Row 1: Title and Theme */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Story Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Artificial Intelligence in Modern Classrooms"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Theme / Focus <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              placeholder="e.g., Tech and Society"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800"
            />
          </div>
        </div>

        {/* Row 2: Intro and Category */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Intro
            </label>
            <input
              type="text"
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
              placeholder="e.g., In a surprising turn of events..."
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800"
            />
          </div>

          <div className="space-y-1.5 relative" ref={categoryDropdownRef}>
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center justify-between">
              <span>Categories <span className="text-rose-500">*</span></span>
              <span className="text-[10px] font-normal text-slate-400 normal-case">{selectedCategories.length} selected</span>
            </label>
            
            {/* Dropdown Button */}
            <button
              type="button"
              onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
              className="w-full min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm bg-white text-slate-800 flex items-center justify-between gap-2 cursor-pointer transition-colors hover:border-slate-300"
            >
              <div className="flex flex-wrap gap-1.5 text-left py-0.5">
                {selectedCategories.length === 0 ? (
                  <span className="text-slate-400">Select Categories...</span>
                ) : (
                  selectedCategories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 text-[#0F4C81] text-xs font-semibold border border-blue-100"
                    >
                      {cat}
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCategories(prev => prev.filter(c => c !== cat));
                        }}
                        className="text-[10px] hover:text-rose-600 font-bold ml-0.5"
                      >
                        ×
                      </span>
                    </span>
                  ))
                )}
              </div>
              <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform flex-shrink-0 ${isCategoryDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Content */}
            {isCategoryDropdownOpen && (
              <div className="absolute left-0 right-0 z-50 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl p-3 max-h-72 flex flex-col gap-2.5 animate-fade-in">
                {/* Search field */}
                <div className="relative flex-shrink-0">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search categories..."
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-xs bg-white text-slate-800"
                  />
                  {categorySearch && (
                    <button
                      type="button"
                      onClick={() => setCategorySearch('')}
                      className="absolute right-3 top-2.5 text-xs text-slate-400 hover:text-slate-600 font-bold"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* Bulk controls */}
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-400 px-1 border-b border-slate-100 pb-1.5 flex-shrink-0">
                  <span>Filtered Categories</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const filteredNames = categories
                          .filter(cat => cat.name.toLowerCase().includes(categorySearch.toLowerCase().trim()))
                          .map(cat => cat.name);
                        setSelectedCategories(prev => {
                          const union = new Set([...prev, ...filteredNames]);
                          return Array.from(union);
                        });
                      }}
                      className="text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-200">|</span>
                    <button
                      type="button"
                      onClick={() => {
                        const filteredNames = categories
                          .filter(cat => cat.name.toLowerCase().includes(categorySearch.toLowerCase().trim()))
                          .map(cat => cat.name);
                        setSelectedCategories(prev => prev.filter(c => !filteredNames.includes(c)));
                      }}
                      className="text-rose-600 hover:text-rose-700 cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                {/* Dropdown Options List */}
                <div className="overflow-y-auto space-y-0.5 pr-1 max-h-44">
                  {categories
                    .filter(cat => cat.name.toLowerCase().includes(categorySearch.toLowerCase().trim()))
                    .length === 0 ? (
                      <div className="text-center py-4 text-xs text-slate-400 font-medium">
                        No categories found
                      </div>
                    ) : (
                      categories
                        .filter(cat => cat.name.toLowerCase().includes(categorySearch.toLowerCase().trim()))
                        .map((cat) => {
                          const isSelected = selectedCategories.includes(cat.name);
                          return (
                            <div
                              key={cat.id}
                              onClick={() => {
                                setSelectedCategories(prev => {
                                  if (prev.includes(cat.name)) {
                                    return prev.filter(c => c !== cat.name);
                                  } else {
                                    return [...prev, cat.name];
                                  }
                                });
                              }}
                              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                                isSelected 
                                  ? 'bg-blue-50/50 text-[#0F4C81]' 
                                  : 'text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              <div className={`h-4 w-4 rounded border flex items-center justify-center transition-all flex-shrink-0 ${
                                isSelected 
                                  ? 'bg-[#0F4C81] border-[#0F4C81] text-white' 
                                  : 'border-slate-300 bg-white'
                              }`}>
                                {isSelected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                              </div>
                              <span className="select-none flex-1 truncate">{cat.name}</span>
                            </div>
                          );
                        })
                    )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Row 2.5: Blurb */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
            BLURB
          </label>
          <input
            type="text"
            value={blurb}
            onChange={(e) => setBlurb(e.target.value)}
            placeholder="e.g., A deep dive into the latest developments."
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800"
          />
        </div>

        {/* Row 3: Pub Date, Center Name and Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Publication Date
            </label>
            <input
              type="date"
              value={pubDate}
              onChange={(e) => setPubDate(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm bg-white text-slate-800"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Center Name <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={centerName}
              onChange={(e) => setCenterName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm bg-white text-slate-800"
            >
              <option value="">Select Center...</option>
              {centers && centers.map((center) => (
                <option key={center.id} value={center.name}>{center.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Initial Status
            </label>
            <div className="flex gap-4 pt-2">
              {(['Draft', 'Published', 'Archived'] as StoryStatus[]).map((st) => (
                <label key={st} className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="radio"
                    name="status"
                    checked={status === st}
                    onChange={() => setStatus(st)}
                    className="h-4 w-4 text-[#0F4C81] focus:ring-[#0F4C81]/20 border-slate-300"
                  />
                  {st}
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Content Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Story Content <span className="text-rose-500">*</span>
            </label>
            
            {/* AI Assistant Button */}
            <button
              type="button"
              onClick={handleAiAnalyze}
              disabled={aiLoading}
              className="flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-[#0F4C81] to-[#2A7DE1] text-white rounded-lg text-xs font-bold hover:opacity-95 disabled:opacity-50 transition-all shadow-sm cursor-pointer"
            >
              {aiLoading ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {aiLoading ? 'AI Generating...' : 'Gemini AI Assistant'}
            </button>
          </div>
          
          <textarea
            required
            rows={12}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Type or paste the complete feature story content here..."
            className="w-full p-4 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm font-sans leading-relaxed text-slate-800"
          />
          <div className="flex justify-between items-center mt-1.5 px-1">
            <span className="text-[10px] text-slate-400 font-medium">
              Write clearly and concisely. Gemini AI can refine your headings.
            </span>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200 flex items-center gap-1.5 shadow-sm">
              <FileText className="h-3.5 w-3.5 text-[#0F4C81]" />
              Word Count: <span className="text-[#0F4C81] font-extrabold">{content ? content.trim().split(/\s+/).filter(Boolean).length : 0}</span>
            </span>
          </div>
        </div>

        {/* Gemini AI Suggestions output */}
        {similarityWarning && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3 text-amber-900 text-sm">
            <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">AI Similarity Warning:</span>
              <p className="mt-1 leading-relaxed text-amber-800">{similarityWarning}</p>
            </div>
          </div>
        )}

        {/* Short Description */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
            AI Generated Short Summary/Discription
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter a brief teaser or editorial pitch (AI can generate this automatically)"
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800"
          />
        </div>

        {/* Keywords and Tags */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wide">
            Keywords / Tags (Comma separated)
          </label>
          <input
            type="text"
            value={keywordsInput}
            onChange={(e) => setKeywordsInput(e.target.value)}
            placeholder="e.g., health, technology, AI, policy"
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2A7DE1]/20 focus:border-[#2A7DE1] text-sm text-slate-800"
          />
        </div>

        {/* Files uploading simulation section */}
        <div className="border-t border-slate-100 pt-6 space-y-4">
          <div>
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Visual Attachments / Images</h4>
            <p className="text-[11px] text-slate-400 mt-0.5">Attach visual references or cover photos for this editorial story (PNG, JPG, etc.)</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Upload Box */}
            <div className="p-6 border-2 border-dashed border-slate-200 hover:border-slate-300 rounded-xl flex flex-col items-center justify-center text-center bg-slate-50/30 hover:bg-slate-50/60 transition-all cursor-pointer group">
              <label className="cursor-pointer space-y-2 w-full h-full block py-4">
                <ImageIcon className="h-8 w-8 text-slate-400 group-hover:text-[#0F4C81] transition-colors mx-auto" />
                <span className="block text-xs font-bold text-slate-700 mt-2">Attach Images</span>
                <span className="block text-[11px] text-slate-400">Supported formats: JPG, PNG, GIF, WebP</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
            </div>

            {/* Attached image previews */}
            <div className="border border-slate-100 bg-slate-50/20 rounded-xl p-4 flex flex-col justify-between min-h-[140px]">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block mb-3">
                  Attached Image Gallery ({images.length})
                </span>
                {images.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 font-medium">
                    No images attached yet.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2.5 max-h-24 overflow-y-auto pr-1">
                    {images.map((img, i) => (
                      <div key={i} className="relative h-14 w-14 rounded-lg border border-slate-200 overflow-hidden group shadow-xs bg-white flex-shrink-0">
                        <img src={img.data} alt={img.name} className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeFile(i)}
                          className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-4 border-t border-slate-100 pt-6 justify-end">
          <button
            type="button"
            onClick={resetForm}
            className="px-6 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 text-sm font-semibold rounded-lg transition-all cursor-pointer"
          >
            Reset Form
          </button>
          
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-8 py-2.5 bg-[#0F4C81] hover:bg-[#0F4C81]/90 text-white text-sm font-bold rounded-lg transition-all shadow-md flex items-center gap-2 cursor-pointer"
          >
            {isSubmitting && <RefreshCw className="h-4 w-4 animate-spin" />}
            {editingStory ? 'Save Changes' : 'Submit Story'}
          </button>
        </div>
      </form>
    </div>
  );
}
