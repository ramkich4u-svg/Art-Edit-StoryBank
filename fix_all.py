import re

# App.tsx
with open("src/App.tsx", "r") as f:
    content = f.read()
content = content.replace("  updateDoc,\n  query", "  updateDoc")
with open("src/App.tsx", "w") as f:
    f.write(content)

# LibraryView.tsx
with open("src/components/LibraryView.tsx", "r") as f:
    content = f.read()
content = content.replace("  ArrowUpDown,\n", "")
with open("src/components/LibraryView.tsx", "w") as f:
    f.write(content)

# PreviewView.tsx
with open("src/components/PreviewView.tsx", "r") as f:
    content = f.read()
content = content.replace("  Maximize2,\n", "")
with open("src/components/PreviewView.tsx", "w") as f:
    f.write(content)

# Sidebar.tsx
with open("src/components/Sidebar.tsx", "r") as f:
    content = f.read()
content = content.replace("  Tags,\n", "")
with open("src/components/Sidebar.tsx", "w") as f:
    f.write(content)

# UploadStoryView.tsx
with open("src/components/UploadStoryView.tsx", "r") as f:
    content = f.read()
content = content.replace("  HelpCircle,\n  Upload,\n  File,\n", "")
with open("src/components/UploadStoryView.tsx", "w") as f:
    f.write(content)
