/**
 * Motor gráfico interactivo del mapa continental en HTML5 Canvas 2D.
 * Soporta zoom anclado al cursor, paneo suave, arrastre desde ciudad aliada
 * para lanzar ataques, fronteras territoriales dinámicas y marchas animadas.
 */
import type { CityNode, FloatingMapEvent, MarchEntity } from '../types/game';
import { getProjectedCityTroops } from './economyTick';
import { MAP_HEIGHT, MAP_WIDTH } from './mapData';
import { formatCompactNumber, formatDuration } from '../utils/mathFormatter';

export interface MapCallbacks {
  onSelectCity: (city: CityNode) => void;
  onInitiateMarch: (source: CityNode, target: CityNode) => void;
}

export class WorldMapEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: MapCallbacks;

  private cities: CityNode[] = [];
  private marches: MarchEntity[] = [];
  private floatingEvents: FloatingMapEvent[] = [];
  private currentUserId = '';
  private recruiterBonusPct = 0;
  private selectedCityId: string | null = null;
  private hoveredCityId: string | null = null;

  // Cámara
  private camX = MAP_WIDTH / 2;
  private camY = MAP_HEIGHT / 2;
  private zoom = 0.85;
  private targetZoom = 0.85;
  private targetCamX = MAP_WIDTH / 2;
  private targetCamY = MAP_HEIGHT / 2;

  // Interacción
  private isPanning = false;
  private dragStartScreen = { x: 0, y: 0 };
  private dragStartCam = { x: 0, y: 0 };
  private marchDragSource: CityNode | null = null;
  private pointerWorld = { x: 0, y: 0 };
  private didMove = false;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private dpr = 1;
  private width = 1280;
  private height = 720;

  // Polígono base del continente
  private readonly continentPoints: Array<[number, number]> = [
    [130, 290], [210, 145], [430, 95], [700, 125], [960, 105],
    [1270, 130], [1495, 250], [1510, 490], [1455, 740], [1310, 900],
    [980, 910], [700, 920], [390, 905], [160, 815], [95, 610], [115, 420],
  ];

  // Cadenas montañosas decorativas
  private readonly mountainPeaks: Array<[number, number, number]> = [
    [350, 280, 22], [385, 295, 16], [760, 250, 26], [800, 270, 18],
    [1080, 320, 24], [1115, 338, 16], [620, 680, 22], [652, 695, 15],
    [875, 645, 25], [912, 660, 17], [1310, 490, 20], [1345, 510, 14],
    [280, 405, 19], [1075, 175, 19], [1165, 690, 20], [540, 865, 17],
  ];

  constructor(canvas: HTMLCanvasElement, callbacks: MapCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('No se pudo inicializar el contexto Canvas 2D.');
    }
    this.ctx = context;
    this.callbacks = callbacks;

    this.handleResize();
    this.bindEvents();
    this.startLoop();
  }

  public updateState(params: {
    cities: CityNode[];
    marches: MarchEntity[];
    currentUserId: string;
    recruiterBonusPct: number;
    selectedCityId: string | null;
    floatingEvents: FloatingMapEvent[];
  }): void {
    this.cities = params.cities;
    this.marches = params.marches;
    this.currentUserId = params.currentUserId;
    this.recruiterBonusPct = params.recruiterBonusPct;
    this.selectedCityId = params.selectedCityId;
    this.floatingEvents = params.floatingEvents;
  }

  public recenterOnCapital(): void {
    const capital =
      this.cities.find((c) => c.ownerId === this.currentUserId && c.isCapital) ||
      this.cities.find((c) => c.ownerId === this.currentUserId);
    if (capital) {
      this.targetCamX = capital.x;
      this.targetCamY = capital.y;
      this.targetZoom = Math.min(1.15, Math.max(0.82, this.zoom));
    } else {
      this.fitWorld();
    }
  }

  public fitWorld(): void {
    const scaleX = (this.width - 60) / MAP_WIDTH;
    const scaleY = (this.height - 130) / MAP_HEIGHT;
    this.targetZoom = Math.max(0.55, Math.min(1.25, Math.min(scaleX, scaleY)));
    this.targetCamX = MAP_WIDTH / 2;
    this.targetCamY = MAP_HEIGHT / 2;
  }

  public zoomBy(factor: number): void {
    this.targetZoom = Math.max(0.5, Math.min(2.2, this.targetZoom * factor));
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.resizeObserver?.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
  }

  private handleResize(): void {
    const updateSize = () => {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(320, rect.width);
      this.height = Math.max(240, rect.height);
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.fitWorld();
    };
    updateSize();
    this.resizeObserver = new ResizeObserver(updateSize);
    this.resizeObserver.observe(this.canvas);
  }

  private bindEvents(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return {
      x: (sx - this.width / 2) / this.zoom + this.camX,
      y: (sy - this.height / 2) / this.zoom + this.camY,
    };
  }

  private findCityAt(wx: number, wy: number): CityNode | null {
    let closest: CityNode | null = null;
    let bestDist = Infinity;
    for (const city of this.cities) {
      const radius = this.getCityRadius(city) + 14;
      const dist = Math.hypot(wx - city.x, wy - city.y);
      if (dist <= radius && dist < bestDist) {
        bestDist = dist;
        closest = city;
      }
    }
    return closest;
  }

  private getCityRadius(city: CityNode): number {
    return Math.min(34, 18 + Math.sqrt(city.level) * 3.1 + (city.isCapital ? 4 : 0));
  }

  private onPointerDown = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = this.screenToWorld(sx, sy);
    this.pointerWorld = world;
    this.dragStartScreen = { x: sx, y: sy };
    this.dragStartCam = { x: this.targetCamX, y: this.targetCamY };
    this.didMove = false;

    const hit = this.findCityAt(world.x, world.y);
    if (hit && hit.ownerId === this.currentUserId && e.button === 0) {
      // Arrastre desde ciudad aliada lanza vector de marcha
      this.marchDragSource = hit;
      this.isPanning = false;
    } else {
      this.marchDragSource = null;
      this.isPanning = true;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = this.screenToWorld(sx, sy);
    this.pointerWorld = world;

    const moveDist = Math.hypot(sx - this.dragStartScreen.x, sy - this.dragStartScreen.y);
    if (moveDist > 6) {
      this.didMove = true;
    }

    if (this.isPanning) {
      this.targetCamX = Math.max(80, Math.min(MAP_WIDTH - 80, this.dragStartCam.x - (sx - this.dragStartScreen.x) / this.zoom));
      this.targetCamY = Math.max(80, Math.min(MAP_HEIGHT - 80, this.dragStartCam.y - (sy - this.dragStartScreen.y) / this.zoom));
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
      this.canvas.style.cursor = 'grabbing';
      return;
    }

    const hovered = this.findCityAt(world.x, world.y);
    this.hoveredCityId = hovered?.id || null;

    if (this.marchDragSource && this.didMove) {
      this.canvas.style.cursor = 'crosshair';
    } else if (hovered) {
      this.canvas.style.cursor = 'pointer';
    } else {
      this.canvas.style.cursor = 'grab';
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const world = this.screenToWorld(sx, sy);
    const targetCity = this.findCityAt(world.x, world.y);

    if (this.marchDragSource) {
      if (this.didMove && targetCity && targetCity.id !== this.marchDragSource.id) {
        this.callbacks.onInitiateMarch(this.marchDragSource, targetCity);
      } else if (!this.didMove) {
        this.callbacks.onSelectCity(this.marchDragSource);
      }
      this.marchDragSource = null;
    } else if (this.isPanning) {
      if (!this.didMove && targetCity) {
        this.callbacks.onSelectCity(targetCity);
      }
      this.isPanning = false;
    }
    this.canvas.style.cursor = 'grab';
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const before = this.screenToWorld(sx, sy);
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    this.targetZoom = Math.max(0.5, Math.min(2.2, this.targetZoom * factor));
    const afterZoom = this.targetZoom;
    this.targetCamX = before.x - (sx - this.width / 2) / afterZoom;
    this.targetCamY = before.y - (sy - this.height / 2) / afterZoom;
  };

  private startLoop(): void {
    const tick = () => {
      this.zoom += (this.targetZoom - this.zoom) * 0.18;
      this.camX += (this.targetCamX - this.camX) * 0.18;
      this.camY += (this.targetCamY - this.camY) * 0.18;
      this.render(Date.now());
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private render(nowMs: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Fondo oceánico oscuro con gradiente radial cartográfico
    const oceanGrad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      80,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.8
    );
    oceanGrad.addColorStop(0, '#121D2D');
    oceanGrad.addColorStop(1, '#070B11');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Retícula náutica muy sutil
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
    ctx.lineWidth = 1;
    const gridStep = 100 * this.zoom;
    const offX = ((-this.camX * this.zoom + this.width / 2) % gridStep + gridStep) % gridStep;
    const offY = ((-this.camY * this.zoom + this.height / 2) % gridStep + gridStep) % gridStep;
    ctx.beginPath();
    for (let x = offX; x < this.width; x += gridStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = offY; y < this.height; y += gridStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // Transformación a coordenadas del mundo
    ctx.save();
    ctx.translate(this.width / 2, this.height / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);

    this.drawContinent(ctx);
    this.drawTerritorialAuras(ctx);
    this.drawMountains(ctx);
    this.drawRoutes(ctx);
    this.drawActiveMarches(ctx, nowMs);
    this.drawCities(ctx, nowMs);
    this.drawMarchDragVector(ctx);
    this.drawFloatingEvents(ctx, nowMs);

    ctx.restore();

    // Rosa de los vientos discreta en esquina inferior derecha
    this.drawCompassRose(ctx, this.width - 54, this.height - 54);

    ctx.restore();
  }

  private traceSmoothPolygon(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
    if (pts.length < 3) return;
    const firstMidX = (pts[pts.length - 1][0] + pts[0][0]) / 2;
    const firstMidY = (pts[pts.length - 1][1] + pts[0][1]) / 2;
    ctx.beginPath();
    ctx.moveTo(firstMidX, firstMidY);
    for (let i = 0; i < pts.length; i++) {
      const curr = pts[i];
      const next = pts[(i + 1) % pts.length];
      const midX = (curr[0] + next[0]) / 2;
      const midY = (curr[1] + next[1]) / 2;
      ctx.quadraticCurveTo(curr[0], curr[1], midX, midY);
    }
    ctx.closePath();
  }

  private drawContinent(ctx: CanvasRenderingContext2D): void {
    // Halo costero exterior
    ctx.save();
    this.traceSmoothPolygon(ctx, this.continentPoints);
    ctx.shadowColor = 'rgba(2, 6, 14, 0.85)';
    ctx.shadowBlur = 45;
    ctx.fillStyle = '#141C27';
    ctx.fill();
    ctx.restore();

    // Borde de agua poco profunda
    this.traceSmoothPolygon(ctx, this.continentPoints);
    ctx.strokeStyle = 'rgba(100, 149, 196, 0.22)';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Relleno topográfico principal
    const landGrad = ctx.createLinearGradient(100, 100, 1500, 900);
    landGrad.addColorStop(0, '#18212C');
    landGrad.addColorStop(0.5, '#1D2631');
    landGrad.addColorStop(1, '#151D26');
    this.traceSmoothPolygon(ctx, this.continentPoints);
    ctx.fillStyle = landGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 161, 75, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Río central sinuoso
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(640, 130);
    ctx.bezierCurveTo(680, 290, 745, 360, 760, 480);
    ctx.bezierCurveTo(780, 620, 815, 720, 845, 910);
    ctx.strokeStyle = 'rgba(15, 29, 46, 0.9)';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(92, 137, 179, 0.22)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  private drawTerritorialAuras(ctx: CanvasRenderingContext2D): void {
    // Fronteras suaves dinámicas por propietario
    ctx.save();
    this.traceSmoothPolygon(ctx, this.continentPoints);
    ctx.clip();

    for (const city of this.cities) {
      const auraR = 128 + city.level * 5;
      const grad = ctx.createRadialGradient(city.x, city.y, 12, city.x, city.y, auraR);
      grad.addColorStop(0, `${city.ownerColor}36`);
      grad.addColorStop(0.55, `${city.ownerColor}18`);
      grad.addColorStop(1, `${city.ownerColor}00`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(city.x, city.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Anillo de frontera territorial punteado sutil
      ctx.strokeStyle = `${city.ownerColor}44`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(city.x, city.y, 76 + city.level * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private drawMountains(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const [mx, my, size] of this.mountainPeaks) {
      // Sombra derecha
      ctx.fillStyle = '#111720';
      ctx.beginPath();
      ctx.moveTo(mx, my - size);
      ctx.lineTo(mx + size * 1.05, my + size * 0.55);
      ctx.lineTo(mx, my + size * 0.55);
      ctx.closePath();
      ctx.fill();

      // Cara iluminada izquierda
      ctx.fillStyle = '#263240';
      ctx.beginPath();
      ctx.moveTo(mx, my - size);
      ctx.lineTo(mx - size * 1.05, my + size * 0.55);
      ctx.lineTo(mx, my + size * 0.55);
      ctx.closePath();
      ctx.fill();

      // Cumbre nevada sutil
      ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
      ctx.beginPath();
      ctx.moveTo(mx, my - size);
      ctx.lineTo(mx - size * 0.28, my - size * 0.42);
      ctx.lineTo(mx + size * 0.28, my - size * 0.42);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawRoutes(ctx: CanvasRenderingContext2D): void {
    const byId = new Map(this.cities.map((c) => [c.id, c]));
    const drawn = new Set<string>();

    ctx.save();
    for (const city of this.cities) {
      for (const targetId of city.connections) {
        const key = [city.id, targetId].sort().join('::');
        if (drawn.has(key)) continue;
        drawn.add(key);

        const target = byId.get(targetId);
        if (!target) continue;

        const isSelectedEdge =
          this.selectedCityId === city.id || this.selectedCityId === target.id;
        const sameOwner = city.ownerId === target.ownerId && city.ownerId !== 'neutral';

        ctx.beginPath();
        ctx.moveTo(city.x, city.y);
        ctx.lineTo(target.x, target.y);

        if (isSelectedEdge) {
          ctx.strokeStyle = 'rgba(212, 161, 75, 0.65)';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([8, 6]);
        } else if (sameOwner) {
          ctx.strokeStyle = `${city.ownerColor}66`;
          ctx.lineWidth = 2;
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 7]);
        }
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawActiveMarches(ctx: CanvasRenderingContext2D, nowMs: number): void {
    const byId = new Map(this.cities.map((c) => [c.id, c]));

    for (const march of this.marches) {
      if (march.status !== 'marching') continue;
      const source = byId.get(march.sourceCityId);
      const target = byId.get(march.targetCityId);
      if (!source || !target) continue;

      const total = Math.max(1000, march.arrivalAtMs - march.startAtMs);
      const progress = Math.max(0, Math.min(1, (nowMs - march.startAtMs) / total));
      const x = source.x + (target.x - source.x) * progress;
      const y = source.y + (target.y - source.y) * progress;
      const angle = Math.atan2(target.y - source.y, target.x - source.x);

      // Línea de marcha animada
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(source.x, source.y);
      ctx.lineTo(target.x, target.y);
      ctx.strokeStyle = march.type === 'attack' ? 'rgba(220, 80, 80, 0.65)' : 'rgba(46, 158, 111, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -(nowMs / 40);
      ctx.stroke();
      ctx.setLineDash([]);

      // Marcador direccional del ejército
      ctx.translate(x, y);
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = march.ownerColor;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-9, -8);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Etiqueta compacta con tropas y ETA
      const remainSec = Math.max(0, (march.arrivalAtMs - nowMs) / 1000);
      const label = `${formatCompactNumber(march.troops)} · ${formatDuration(remainSec)}`;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = 'rgba(11, 16, 24, 0.92)';
      ctx.strokeStyle = march.ownerColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -26, tw, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F1F5F9';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, -17);

      ctx.restore();
    }
  }

  private drawCities(ctx: CanvasRenderingContext2D, nowMs: number): void {
    for (const city of this.cities) {
      const r = this.getCityRadius(city);
      const isPlayer = city.ownerId === this.currentUserId;
      const isSelected = city.id === this.selectedCityId;
      const isHovered = city.id === this.hoveredCityId;
      const isDragTarget =
        this.marchDragSource && this.didMove && isHovered && city.id !== this.marchDragSource.id;

      ctx.save();
      ctx.translate(city.x, city.y);

      // Anillo de selección o objetivo
      if (isSelected || isDragTarget) {
        ctx.strokeStyle = isDragTarget ? '#E05252' : '#D4A14B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isHovered) {
        ctx.strokeStyle = 'rgba(230, 235, 242, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Base de fortaleza circular con muralla
      ctx.fillStyle = '#0D131C';
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      ctx.fill();

      const bodyGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, 2, 0, 0, r);
      bodyGrad.addColorStop(0, '#2C3849');
      bodyGrad.addColorStop(1, '#141B26');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = city.ownerColor;
      ctx.lineWidth = city.isCapital ? 4 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Almenas del castillo interior
      ctx.fillStyle = city.ownerColor;
      ctx.fillRect(-7, -7, 14, 13);
      ctx.fillRect(-9, -11, 4, 5);
      ctx.fillRect(-2, -11, 4, 5);
      ctx.fillRect(5, -11, 4, 5);
      ctx.fillStyle = '#0B1018';
      ctx.fillRect(-2.5, 0, 5, 6);

      // Corona si es capital
      if (city.isCapital) {
        ctx.fillStyle = '#E5B863';
        ctx.beginPath();
        ctx.moveTo(-7, -r - 2);
        ctx.lineTo(-8, -r - 10);
        ctx.lineTo(-3, -r - 6);
        ctx.lineTo(0, -r - 12);
        ctx.lineTo(3, -r - 6);
        ctx.lineTo(8, -r - 10);
        ctx.lineTo(7, -r - 2);
        ctx.closePath();
        ctx.fill();
      }

      // Etiqueta de nivel (esquina superior derecha)
      ctx.fillStyle = '#0B1018';
      ctx.strokeStyle = '#D4A14B';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(r * 0.45, -r - 4, 30, 15, 3);
      ctx.fill();
      ctx.stroke();
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#F4D392';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`N${city.level}`, r * 0.45 + 15, -r + 3.5);

      // Tropas actuales proyectadas en vivo
      const troops = getProjectedCityTroops(city, nowMs, isPlayer, this.recruiterBonusPct);
      const troopText = formatCompactNumber(troops);
      ctx.font = '600 11px "JetBrains Mono", monospace';
      const pillW = Math.max(44, ctx.measureText(troopText).width + 14);
      ctx.fillStyle = 'rgba(11, 16, 24, 0.94)';
      ctx.strokeStyle = `${city.ownerColor}CC`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-pillW / 2, r - 6, pillW, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(troopText, 0, r + 3.5);

      // Nombre de ciudad debajo
      ctx.font = '600 11.5px "Manrope", sans-serif';
      const nameW = ctx.measureText(city.name).width;
      ctx.fillStyle = 'rgba(9, 13, 20, 0.72)';
      ctx.fillRect(-nameW / 2 - 4, r + 15, nameW + 8, 15);
      ctx.fillStyle = isPlayer ? '#D8F3E5' : '#D5DCE6';
      ctx.fillText(city.name, 0, r + 22.5);

      ctx.restore();
    }
  }

  private drawMarchDragVector(ctx: CanvasRenderingContext2D): void {
    if (!this.marchDragSource || !this.didMove) return;
    const src = this.marchDragSource;
    const endX = this.pointerWorld.x;
    const endY = this.pointerWorld.y;
    const hovered = this.hoveredCityId ? this.cities.find((c) => c.id === this.hoveredCityId) : null;
    const tx = hovered && hovered.id !== src.id ? hovered.x : endX;
    const ty = hovered && hovered.id !== src.id ? hovered.y : endY;
    const isReinforce = hovered && hovered.ownerId === this.currentUserId && hovered.id !== src.id;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(src.x, src.y);
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = isReinforce ? '#2E9E6F' : '#E05252';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([10, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    const angle = Math.atan2(ty - src.y, tx - src.x);
    ctx.translate(tx, ty);
    ctx.rotate(angle);
    ctx.fillStyle = isReinforce ? '#2E9E6F' : '#E05252';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -8);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-14, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawFloatingEvents(ctx: CanvasRenderingContext2D, nowMs: number): void {
    ctx.save();
    ctx.font = '700 13px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    for (const ev of this.floatingEvents) {
      const age = nowMs - ev.createdAt;
      if (age > 2400) continue;
      const t = age / 2400;
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.fillStyle = '#0B1018';
      ctx.fillText(ev.text, ev.x + 1, ev.y - 36 - t * 32 + 1);
      ctx.fillStyle = ev.color;
      ctx.fillText(ev.text, ev.x, ev.y - 36 - t * 32);
    }
    ctx.restore();
  }

  private drawCompassRose(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#D4A14B';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, -4);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(5, 0);
    ctx.lineTo(0, 4);
    ctx.lineTo(-5, 0);
    ctx.closePath();
    ctx.fill();

    ctx.font = '700 9px "Cinzel", serif';
    ctx.fillStyle = '#E5B863';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -29);
    ctx.restore();
  }
}
