// V0.19 (review 22): photos are made smaller on the phone before they are sent. Newer iPhones take photos of 20 MB and more, which
// were too big to send and made "Add a photo" do nothing. The photo is turned upright and saved as a JPEG no longer than maxSide
// pixels on its long side. If the phone cannot open the photo here (for example an HEIC photo in Chrome), it is sent as it is and the
// server turns it into a JPEG or says why it cannot.
export async function shrinkPhoto(file, { maxSide = 1600, quality = 0.86, onlyOver = 0 } = {}) {
  if (!file || !/^image\//.test(file.type || 'image/') || file.size <= onlyOver) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h); bmp.close?.();
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', quality));
    if (!blob || (blob.size >= file.size && k === 1 && /jpe?g/.test(file.type))) return file;
    return new File([blob], (file.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch { return file; }
}
export const shrinkAll = (files, opts) => Promise.all([...files].map((f) => shrinkPhoto(f, opts)));
