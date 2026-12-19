/**
 * Extract the dominant average color from an image URL.
 * Draws the image onto an 8×8 canvas, reads the average RGB via getImageData.
 * Returns an rgb() string, or null if extraction fails (CORS, load error, etc.).
 */
export async function extractDominantColor(src: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(null);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 8;
        canvas.height = 8;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.drawImage(img, 0, 0, 8, 8);
        const imgData = ctx.getImageData(0, 0, 8, 8).data;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;

        for (let i = 0; i < imgData.length; i += 4) {
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          const a = imgData[i + 3];

          if (a > 125) {
            rSum += r;
            gSum += g;
            bSum += b;
            count++;
          }
        }

        if (count === 0) {
          resolve(null);
          return;
        }

        const rAvg = Math.round(rSum / count);
        const gAvg = Math.round(gSum / count);
        const bAvg = Math.round(bSum / count);

        resolve(`rgb(${rAvg}, ${gAvg}, ${bAvg})`);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      resolve(null);
    };

    img.src = src;
  });
}

/** The same hue as a light would throw it: strong and mid-bright. Greys and failures come out house red. */
export function vivid(rgb: string | null): string {
  const m = rgb?.match(/(\d+),\s*(\d+),\s*(\d+)/);
  if (!m) return '#e63232';
  const [r, g, b] = [+m[1] / 255, +m[2] / 255, +m[3] / 255];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < .035) return '#e63232';
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return `hsl(${Math.round(h * 60)} 78% 52%)`;
}
