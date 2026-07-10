import { Story } from '../types';

export function generateWordHtml(story: Story): string {
  // Convert newlines in content to double line-breaks for HTML rendering
  const formattedContent = story.content
    ? story.content.split('\n').map(p => `<p style="text-align: justify; margin-bottom: 12pt; line-height: 1.6;">${p}</p>`).join('')
    : '';

  return `<!DOCTYPE html>
<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
<head>
  <meta charset="utf-8">
  <title>${story.title}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page {
      size: 8.5in 11in;
      margin: 1.0in 1.0in 1.0in 1.0in;
      mso-header-margin: 0.5in;
      mso-footer-margin: 0.5in;
      mso-paper-source: 0;
    }
    body {
      font-family: 'Calibri', 'Arial', sans-serif;
      font-size: 11pt;
      line-height: 1.6;
      color: #1e293b;
      margin: 0;
      padding: 0;
    }
    h1 {
      font-family: 'Georgia', 'Times New Roman', serif;
      font-size: 26pt;
      font-weight: bold;
      color: #0f172a;
      margin-top: 0;
      margin-bottom: 18pt;
      line-height: 1.2;
      text-align: justify;
    }
    .meta-box {
      border: 1px solid #e2e8f0;
      background-color: #f8fafc;
      padding: 12pt;
      margin-bottom: 24pt;
    }
    .meta-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 6pt;
    }
    .meta-label {
      font-size: 9pt;
      font-weight: bold;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding-bottom: 2pt;
    }
    .meta-value {
      font-size: 11pt;
      font-weight: bold;
      color: #0f172a;
      padding-bottom: 8pt;
    }
    .section-title {
      font-family: 'Arial', sans-serif;
      font-size: 11pt;
      font-weight: bold;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 1px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4pt;
      margin-top: 24pt;
      margin-bottom: 10pt;
    }
    .intro-text {
      font-size: 14pt;
      font-weight: bold;
      color: #1e293b;
      line-height: 1.5;
      margin-bottom: 18pt;
      text-align: justify;
    }
    .blurb-text {
      font-size: 11pt;
      font-weight: bold;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 18pt;
      text-align: justify;
    }
    .content-body {
      font-size: 11pt;
      line-height: 1.6;
      color: #0f172a;
      text-align: justify;
    }
  </style>
</head>
<body>
  <h1>${story.title}</h1>

  <!-- Metadata Table for perfect layout alignment in Word -->
  <div class="meta-box">
    <table class="meta-grid">
      <tr>
        <td class="meta-label" style="width: 50%;">Story Writer</td>
        <td class="meta-label" style="width: 50%;">Date of Publication</td>
      </tr>
      <tr>
        <td class="meta-value">${story.authorName || 'N/A'}</td>
        <td class="meta-value">${story.publicationDate || new Date(story.uploadDate).toLocaleDateString()}</td>
      </tr>
      <tr>
        <td class="meta-label" style="width: 50%;">Theme</td>
        <td class="meta-label" style="width: 50%;">Category</td>
      </tr>
      <tr>
        <td class="meta-value">${story.theme || 'N/A'}</td>
        <td class="meta-value">${story.category || 'N/A'}</td>
      </tr>
    </table>
  </div>

  ${story.intro ? `
  <div class="section-title">Intro</div>
  <div class="intro-text">${story.intro}</div>
  ` : ''}

  ${story.blurb ? `
  <div class="section-title">Blurb</div>
  <div class="blurb-text">${story.blurb}</div>
  ` : ''}

  <div class="section-title">Story Content</div>
  <div class="content-body">
    ${formattedContent}
  </div>
</body>
</html>`;
}
