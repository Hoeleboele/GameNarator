const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read image'))
    }
    img.src = url
  })
}

function render(img: HTMLImageElement, maxSide: number, quality: number) {
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.width * scale))
  canvas.height = Math.max(1, Math.round(img.height * scale))
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
  const webp = canvas.toDataURL('image/webp', quality)
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality)
}

/** Validates, downsizes and generates a thumbnail for an uploaded artwork file. */
export async function processArtwork(file: File): Promise<{ image: string; thumbnail: string }> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Please choose a JPG, PNG or WEBP image.')
  if (file.size > 25 * 1024 * 1024) throw new Error('Image is too large (max 25 MB).')
  const img = await loadImage(file)
  return { image: render(img, 900, 0.82), thumbnail: render(img, 200, 0.7) }
}
