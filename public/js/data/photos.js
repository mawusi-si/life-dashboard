const LONGEST = 1600;

// Photos are redrawn before they leave the device: smaller, always JPEG, and without
// the place and camera details that phones write into them.
async function toJpeg(file) {
  let picture;
  try { picture = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('This picture can’t be opened here. Try a JPEG or PNG.'); }
  const scale = Math.min(1, LONGEST / Math.max(picture.width, picture.height)), canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return new Promise((done, fail) => { canvas.toBlob((b) => (b ? done(b) : fail(new Error('This picture can’t be opened here.'))), 'image/jpeg', 0.85); });
}

// Saved photos are fetched once and kept in memory only.
export function createPhotos({ api, onReady }) {
  const urls = new Map();
  return {
    url(id) {
      if (!id) return null;
      if (!urls.has(id)) {
        urls.set(id, null);
        api.blob(id).then((b) => { urls.set(id, URL.createObjectURL(b)); onReady(); }).catch(() => { setTimeout(() => urls.delete(id), 10_000); });
      }
      return urls.get(id);
    },
    async add(file) {
      const jpeg = await toJpeg(file), { id } = await api.addBlob(jpeg, 'image/jpeg');
      urls.set(id, URL.createObjectURL(jpeg));
      return id;
    },
    remove: (id) => api.post('/api/blob/delete', { id }).catch(() => {}),
    close() { for (const u of urls.values()) if (u) URL.revokeObjectURL(u); urls.clear(); },
  };
}
