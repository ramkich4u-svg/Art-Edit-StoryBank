import re

with open("src/App.tsx", "r") as f:
    content = f.read()

target = """  // Cross-tab interaction navigators
    setPreviewStory(null);"""

replacement = """  // Cross-tab interaction navigators
  const handleNavigateToTab = (tab: string, _query?: string) => {
    setPreviewStory(null);"""

content = content.replace(target, replacement)

with open("src/App.tsx", "w") as f:
    f.write(content)
