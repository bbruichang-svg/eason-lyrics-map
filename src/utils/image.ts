/**
 * 图片压缩：缩小至大边 ≤1200px，格式 webp，质量 0.8
 * 若仍超限则降质量至 0.6 jpeg
 */
export function compressImage(file: File, maxSizeBytes = 2 * 1024 * 1024): Promise<File> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (e) => {
      const img = new Image();
      img.src = e.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        const MAX = 1200;
        if (width > MAX || height > MAX) {
          if (width > height) { height = (height / width) * MAX; width = MAX; }
          else { width = (width / height) * MAX; height = MAX; }
        }
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);

        const tryCompress = (type: string, quality: number) =>
          new Promise<Blob | null>((res) => canvas.toBlob(res, type, quality));

        tryCompress('image/webp', 0.8).then((blob) => {
          if (!blob) { reject(new Error('压缩失败')); return; }
          if (blob.size > maxSizeBytes) {
            tryCompress('image/jpeg', 0.6).then((b2) => {
              if (!b2) { reject(new Error('压缩失败')); return; }
              resolve(new File([b2], file.name, { type: 'image/jpeg' }));
            });
          } else {
            resolve(new File([blob], file.name, { type: blob.type }));
          }
        });
      };
    };
    reader.onerror = reject;
  });
}