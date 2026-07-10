import React, { useState } from 'react';
import { 
  ArrowLeft, 
  User, 
  Tag, 
  Layers, 
  Calendar, 
  Building, 
  FileDown, 
  Clock, 
  X,
  FileText,
  Edit3
} from 'lucide-react';
import { Story } from '../types';
import { generateWordHtml } from '../utils/download';

interface PreviewViewProps {
  story: Story;
  allStories?: Story[];
  onBack: () => void;
  addNotification: (message: string, type: 'success' | 'info' | 'warning' | 'error') => void;
}

export function PreviewView({ story, allStories = [], onBack, addNotification }: PreviewViewProps) {
  const [currentStory, setCurrentStory] = useState<Story>(story);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'preview' | 'full'>('preview');

  // Keep state synced if the parent selection changes
  React.useEffect(() => {
    setCurrentStory(story);
  }, [story]);

  // Scoring engine to find the top 5 similar stories
  const similarStories = React.useMemo(() => {
    if (!allStories || allStories.length === 0) return [];
    
    const extractWords = (text: string) => {
      if (!text) return [];
      return text.toLowerCase().replace(/[^a-z0-9s]/g, '').split(/s+/).filter(w => w.length > 3);
    };
    const currentBlurbWords = extractWords(currentStory.blurb || '');

    const scored = allStories
      .filter((s) => s.id !== currentStory.id)
      .map((s) => {
        let score = 0;
        // Same category
        if (s.category && s.category === currentStory.category) score += 3;
        // Same theme
        if (s.theme && s.theme.toLowerCase().trim() === currentStory.theme.toLowerCase().trim()) score += 2;
        
        // Overlapping keywords
        if (s.keywords && currentStory.keywords) {
          const sharedKeywords = s.keywords.filter(kw => 
            currentStory.keywords.some(ckw => ckw.toLowerCase().trim() === kw.toLowerCase().trim())
          );
          score += sharedKeywords.length * 1.5;
        }

        // Overlapping words in AI Generated Brief
        if (currentBlurbWords.length > 0) {
          const sBlurbWords = extractWords(s.blurb || '');
          const sharedBlurbWords = sBlurbWords.filter(w => currentBlurbWords.includes(w));
          score += sharedBlurbWords.length * 0.5;
        }

        return { story: s, score };
      });
      
    // Sort descending by similarity score
    scored.sort((a, b) => b.score - a.score);
    
    // Filter to ones with positive score
    const finalStories = scored.filter(item => item.score > 0).map(item => item.story);
    
    return finalStories.slice(0, 5);
  }, [allStories, currentStory]);



  const triggerDownload = (format: 'doc' | 'pdf') => {
    addNotification(`Generating ${format.toUpperCase()} download for "${currentStory.title}"...`, 'info');
    
    setTimeout(() => {
      if (format === 'doc') {
        if (currentStory.wordFileUrl && currentStory.wordFileName) {
          const a = document.createElement('a');
          a.href = currentStory.wordFileUrl;
          a.download = currentStory.wordFileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } else {
          const htmlContent = generateWordHtml(currentStory);
          const blob = new Blob([htmlContent], { type: 'application/msword' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${currentStory.title.replace(/\s+/g, '_')}_Editorial_Bank.doc`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      } else {
        if (currentStory.pdfUrl && currentStory.pdfFileName) {
          const a = document.createElement('a');
          a.href = currentStory.pdfUrl;
          a.download = currentStory.pdfFileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } else {
          const text = `STORY TITLE: ${currentStory.title}\nTHEME: ${currentStory.theme}\nWRITER NAME: ${currentStory.authorName}\nDATE OF PUBLICATION: ${currentStory.publicationDate}\nINTRO: ${currentStory.intro || ''}\nBLURB: ${currentStory.blurb || ''}\n\nBODY CONTENT:\n${currentStory.content}`;
          const blob = new Blob([text], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${currentStory.title.replace(/\s+/g, '_')}_Editorial_Bank.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      }
      addNotification(`Download started successfully!`, 'success');
    }, 500);
  };

  const isViewingSimilar = currentStory.id !== story.id;

  return (
    <div className="bg-white border border-slate-200 rounded-[12px] shadow-sm p-6 lg:p-10 max-w-7xl mx-auto animate-fade-in space-y-8 relative animate-fade-in">
      {/* Back Button and action float */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors bg-slate-50 hover:bg-slate-100 px-4 py-2 rounded-lg border border-slate-200 cursor-pointer"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
            Back to Library
          </button>

          {/* View mode toggle */}
          <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 shadow-sm">
            <button
              onClick={() => setViewMode('preview')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                viewMode === 'preview'
                  ? 'bg-white text-[#0F4C81] shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Preview
            </button>
            <button
              onClick={() => setViewMode('full')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                viewMode === 'full'
                  ? 'bg-white text-[#0F4C81] shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Full Story View
            </button>
          </div>
        </div>

        <div className="flex gap-2 w-full sm:w-auto justify-end">
          {/* Word Download */}
          <button
            onClick={() => triggerDownload('doc')}
            className="flex items-center gap-1.5 text-xs font-bold text-[#0F4C81] bg-blue-50/60 hover:bg-blue-100/80 border border-blue-200 px-4 py-2 rounded-lg transition-all shadow-sm cursor-pointer"
          >
            <FileDown className="h-4 w-4" />
            Download Word
          </button>
          
          {/* PDF Download */}
          <button
            onClick={() => triggerDownload('pdf')}
            className="flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-4 py-2 rounded-lg transition-all shadow-sm cursor-pointer"
          >
            <FileDown className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </div>

      {isViewingSimilar && (
        <div className="bg-blue-50 border border-blue-200 text-[#0F4C81] px-5 py-3.5 rounded-xl flex items-center justify-between text-xs sm:text-sm animate-fade-in shadow-sm">
          <span className="font-semibold flex items-center gap-2">
            <Clock className="h-4 w-4 animate-pulse text-[#0F4C81]" />
            Currently viewing similar story brief on the left.
          </span>
          <button 
            onClick={() => {
              setCurrentStory(story);
              addNotification(`Returned to original story: "${story.title}"`, 'success');
            }}
            className="text-xs font-bold bg-[#0F4C81] hover:bg-[#0F4C81]/90 text-white px-3 py-1.5 rounded-lg transition-all shadow-sm cursor-pointer"
          >
            Back to original
          </button>
        </div>
      )}

      {/* Two-Column Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
        {/* Left Column: Active Story Details & Content */}
        <div className="lg:col-span-8 space-y-8 min-w-0">
          {viewMode === 'preview' ? (
            /* Story Content Viewport */
            <article className="space-y-6">
              <div>
                <h1 className="text-3xl lg:text-4xl font-extrabold text-slate-950 font-sans tracking-tight leading-tight">
                  {currentStory.title}
                </h1>
                {currentStory.intro && (
                  <p className="text-xl font-bold text-slate-800 mt-4 leading-relaxed">
                    {currentStory.intro}
                  </p>
                )}
                {currentStory.description && (
                  <div className="mt-8 pt-6 border-t border-slate-100">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#0F4C81] border border-blue-100 uppercase tracking-wider">
                        AI Generated Short Summary/Discription
                      </span>
                    </div>
                    <p className="text-lg text-slate-600 font-medium italic border-l-4 border-[#0F4C81] pl-4 leading-relaxed">
                      {currentStory.description}
                    </p>
                  </div>
                )}
              </div>
            </article>
          ) : (
            /* Full Story View */
            <article className="space-y-8 animate-fade-in">
              <div>
                <span className="inline-block px-2.5 py-1 text-[10px] font-bold rounded-md bg-blue-50 text-[#0F4C81] uppercase tracking-wider border border-blue-100 mb-2">
                  Full Story View
                </span>
                <h1 className="text-3xl lg:text-4xl font-extrabold text-slate-950 font-sans tracking-tight leading-tight">
                  {currentStory.title}
                </h1>
              </div>

              {/* Details Section Grid (Moved to top) */}
              <div className="bg-slate-50/50 p-6 rounded-xl border border-slate-100 flex flex-col gap-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Story Writer</span>
                    <div className="flex items-center gap-1.5 text-slate-800 font-semibold text-sm">
                      <User className="h-4 w-4 text-slate-500" />
                      <span className="truncate">{currentStory.authorName}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Date of Publication</span>
                    <div className="flex items-center gap-1.5 text-slate-800 font-semibold text-sm">
                      <Calendar className="h-4 w-4 text-slate-500" />
                      <span className="truncate">{new Date(currentStory.publicationDate || currentStory.uploadDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </div>
                  </div>
                  {currentStory.centerName && (
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Center / Edition</span>
                      <div className="flex items-center gap-1.5 text-blue-700 font-bold text-sm">
                        <Building className="h-4 w-4" />
                        <span className="truncate">{currentStory.centerName}</span>
                      </div>
                    </div>
                  )}
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Theme</span>
                    <div className="flex items-center gap-1.5 text-slate-800 font-semibold text-sm">
                      <Tag className="h-4 w-4 text-slate-500" />
                      <span className="truncate">{currentStory.theme}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Category</span>
                    <div className="flex items-center gap-1.5 text-slate-800 font-semibold text-sm">
                      <Layers className="h-4 w-4 text-slate-500" />
                      <span className="truncate">{currentStory.category}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Word Count</span>
                    <div className="flex items-center gap-1.5 text-[#0F4C81] font-bold text-sm">
                      <FileText className="h-4 w-4 text-[#0F4C81]" />
                      <span>{currentStory.content ? currentStory.content.trim().split(/\s+/).filter(Boolean).length : 0} words</span>
                    </div>
                  </div>
                </div>
                {currentStory.editedBy && (
                  <div className="pt-3 border-t border-slate-100 flex items-center gap-6">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Edited By</span>
                      <div className="flex items-center gap-1.5 text-amber-700 font-semibold text-sm">
                        <Edit3 className="h-4 w-4" />
                        <span className="truncate">{currentStory.editedBy}</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Updated On</span>
                      <div className="flex items-center gap-1.5 text-slate-700 font-semibold text-sm">
                        <Calendar className="h-4 w-4 text-slate-500" />
                        <span className="truncate">{currentStory.editedOn ? new Date(currentStory.editedOn).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {currentStory.intro && (
                <div className="bg-slate-50/50 p-5 rounded-xl border border-slate-100">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Intro</span>
                  <p className="text-xl font-bold text-slate-800 leading-relaxed">
                    {currentStory.intro}
                  </p>
                </div>
              )}

              {currentStory.blurb && (
                <div className="bg-slate-50/50 p-5 rounded-xl border border-slate-100">
                  <span className="inline-block px-2.5 py-1 mb-2 bg-blue-50 text-blue-500 text-[10px] font-bold uppercase tracking-wider rounded-full border border-blue-100/50">BLURB</span>
                  <p className="text-md text-slate-600 font-semibold leading-relaxed">
                    {currentStory.blurb}
                  </p>
                </div>
              )}

              {/* Story Content */}
              <div className="border-t border-slate-100 pt-6">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-3">Story Content</span>
                <div className="text-slate-800 text-lg leading-relaxed font-sans whitespace-pre-line space-y-4">
                  {currentStory.content}
                </div>
              </div>
            </article>
          )}
        </div>

        {/* Right Column: Similar Stories Panel */}
        <div className="lg:col-span-4 bg-slate-50/70 border border-slate-200/80 p-5 rounded-2xl space-y-4 lg:sticky lg:top-6 self-start">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0F4C81]" />
              Similar Stories
            </h3>
            <span className="text-[10px] font-bold text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded-full">
              {similarStories.length} Found
            </span>
          </div>

          {similarStories.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs italic">
              No matching similar stories found.
            </div>
          ) : (
            <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
              {similarStories.map((s) => {
                const sWordCount = s.content ? s.content.trim().split(/\s+/).filter(Boolean).length : 0;
                const isCurrent = s.id === currentStory.id;
                
                return (
                  <div
                    key={s.id}
                    onClick={() => {
                      if (!isCurrent) {
                        setCurrentStory(s);
                        addNotification(`Showing brief for: "${s.title}"`, 'info');
                      }
                    }}
                    className={`group p-3.5 rounded-xl border transition-all text-left ${
                      isCurrent 
                        ? 'bg-blue-50/60 border-blue-200 shadow-sm pointer-events-none'
                        : 'bg-white border-slate-200/80 hover:border-blue-200 hover:shadow-sm cursor-pointer'
                    }`}
                  >
                    <h4 className={`text-xs font-bold leading-snug transition-colors line-clamp-2 ${
                      isCurrent 
                        ? 'text-[#0F4C81]'
                        : 'text-slate-800 group-hover:text-[#0F4C81]'
                    }`}>
                      {s.title}
                    </h4>
                    
                    <div className="flex flex-wrap items-center gap-1.5 mt-2.5 text-[10px] text-slate-400 font-bold">
                      <span className="flex items-center gap-1 bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200/50">
                        <FileText className="h-3 w-3 text-slate-500" />
                        {sWordCount} words
                      </span>
                      
                      {s.category && (
                        <span className="bg-blue-50 text-[#0F4C81] px-1.5 py-0.5 rounded uppercase text-[9px] tracking-wide border border-blue-100/50">
                          {s.category}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="text-[10px] text-slate-400 text-center pt-2 leading-relaxed italic border-t border-slate-200/40">
            💡 Click on a similar story's headline above to instantly display its brief and details on the left.
          </div>
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSelectedImage(null)}
        >
          <button 
            onClick={() => setSelectedImage(null)}
            className="absolute top-6 right-6 text-white/70 hover:text-white"
          >
            <X className="h-8 w-8" />
          </button>
          <img src={selectedImage} alt="Enlarged Reference Attachment" className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg" />
        </div>
      )}
    </div>
  );
}
