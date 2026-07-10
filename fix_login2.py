import re

with open("src/components/LoginView.tsx", "r") as f:
    content = f.read()

content = content.replace("catch (e) { /* ignore */ }", "catch (_e) { /* ignore */ }")

with open("src/components/LoginView.tsx", "w") as f:
    f.write(content)
