import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, NoColorSpace, RepeatWrapping } from 'three';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import landUrl from 'world-atlas/land-50m.json?url';

function texture(canvas: HTMLCanvasElement) {
  const t = new CanvasTexture(canvas);
  t.colorSpace = NoColorSpace;
  t.wrapS = RepeatWrapping;
  t.wrapT = ClampToEdgeWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  return t;
}

function canvasOf(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas 2D tidak tersedia');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  return { canvas, ctx };
}

/** Menggambar garis pantai Natural Earth. Teksturnya kosong dulu, lalu terisi saat data tiba. */
export function createEarthMap(W: number) {
  const H = W / 2;
  const sharp = canvasOf(W, H);
  const soft = canvasOf(256, 128);
  const land = texture(sharp.canvas);
  const landSoft = texture(soft.canvas);

  const ready = fetch(landUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`Garis pantai gagal dimuat (${r.status})`);
      return r.json() as Promise<Topology<{ land: GeometryCollection }>>;
    })
    .then((topology) => {
      const { ctx } = sharp;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      for (const f of feature(topology, topology.objects.land).features) {
        const g = f.geometry;
        const polygons = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
        for (const ring of polygons.flat()) {
          ring.forEach(([lon, lat], i) => {
            const x = ((lon + 180) / 360) * W;
            const y = ((90 - lat) / 180) * H;
            if (i) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          });
          ctx.closePath();
        }
      }
      ctx.fill('evenodd');
      // Memperkecil lalu membaca dengan filter linear memberi kedalaman laut yang halus.
      soft.ctx.imageSmoothingQuality = 'high';
      const step = canvasOf(512, 256);
      step.ctx.drawImage(sharp.canvas, 0, 0, 512, 256);
      soft.ctx.drawImage(step.canvas, 0, 0, 256, 128);
      land.needsUpdate = landSoft.needsUpdate = true;
    });

  return { land, landSoft, ready };
}
