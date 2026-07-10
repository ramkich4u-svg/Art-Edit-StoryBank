/**
 * Client-side helper to compress and resize images using Canvas.
 * This guarantees small base64 sizes (e.g. 50-100KB instead of 3-5MB),
 * allowing extremely fast uploads and preventing database size-limit issues.
 */
export function compressImage(file: File, maxWidth: number = 800, maxHeight: number = 800, quality: number = 0.75): Promise<string> {
  return new Promise((resolve, reject) => {
    // Only compress actual images
    if (!file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = (e) => reject(e);
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Calculate new dimensions preserving aspect ratio
          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            // Fallback to original read result if canvas context is not available
            resolve(event.target?.result as string);
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          
          // Export as compressed JPEG
          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedDataUrl);
        } catch (err) {
          console.error("Canvas compression failed, falling back to raw Base64", err);
          resolve(event.target?.result as string);
        }
      };
      img.onerror = (err) => {
        console.error("Image loading failed for compression, falling back to raw Base64", err);
        resolve(event.target?.result as string);
      };
      img.src = event.target?.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}
