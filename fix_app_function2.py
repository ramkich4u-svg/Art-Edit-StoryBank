import re

with open("src/App.tsx", "r") as f:
    content = f.read()

target = """  // Cross-tab interaction navigators
  const handleNavigateToTab = (tab: string, _query?: string) => {
    setPreviewStory(null);
    setEditingStory(null);
        
    const targetTab = tab === 'categories' ? 'library' : tab;
    setActiveTab(targetTab);
  };"""

replacement = """  // Cross-tab interaction navigators
  const handleNavigateToTab = (tab: string, queryParam?: string) => {
    setPreviewStory(null);
    setEditingStory(null);
    if (queryParam) {
      setPrefilledSearchQuery(queryParam);
    } else {
      setPrefilledSearchQuery('');
    }
    
    const targetTab = tab === 'categories' ? 'library' : tab;
    setActiveTab(targetTab);
  };"""

content = content.replace(target, replacement)

with open("src/App.tsx", "w") as f:
    f.write(content)
