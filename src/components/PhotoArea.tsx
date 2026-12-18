import { useId, useRef, useState, type PointerEvent } from 'react';
import { frontalAreaFromPhoto, kFillFor } from '../core/area';
import { INPUT_LIMITS, type BodyTypeId } from '../core/constants';
import {
  MAX_OUTLINE_POINTS, measureFrontSilhouette, scaleFrontSilhouette, scaleMeasuredBySpanPx,
  type OutlineError, type OutlineGeometry, type PointPx,
} from '../core/frontSilhouette';
import { parseTireSize } from '../core/tire';
import { useI18n } from '../i18n/I18nProvider';
import './PhotoArea.css';

const messages = {
  ru: {
    mode: 'Способ оценки по фото', outline: 'По контуру', box: 'По рамке (k_fill)',
    frontal: 'Используйте фото строго спереди, без наклона и заметной перспективы.',
    trace: 'Ставьте точки по краю силуэта по порядку, затем нажмите «Замкнуть контур». Не повторяйте первую точку.',
    frame: 'Обведите силуэт рамкой. Площадь будет оценена по типичному коэффициенту заполнения, а не измерена по контуру.',
    scale: 'Укажите точную ширину или высоту именно выделенного силуэта. Если размер без зеркал, не включайте их в обводку.',
    undo: 'Убрать точку', clear: 'Очистить контур', close: 'Замкнуть контур', reopen: 'Продолжить обводку',
    tooFew: 'Нужно не менее трёх точек.', tooMany: 'Допускается не более 512 точек.',
    small: 'Контур слишком мал. Возьмите фото, где автомобиль крупнее.',
    degenerate: 'Контур вырожден: уберите повторяющиеся точки и обведите силуэт целиком.',
    intersection: 'Линии контура пересекаются или накладываются. Исправьте порядок точек.',
    range: 'Проверьте размер и выделение: допустимы ширина 1–3 м, высота 0,8–3,5 м, площадь 0,5–10 м².',
    tireAxis: 'Шина', tireSize: 'Типоразмер шин, напр. 225/55 R17', tireDia: 'Ø колеса, м',
    tireMark: 'Режим «Шина»: поставьте две точки на диаметре колеса (верх и низ шины на фото) — масштаб возьмётся из типоразмера.',
    result: 'Оценка по контуру', m: 'м', m2: 'м²',
  },
  en: {
    mode: 'Photo estimation method', outline: 'Outline', box: 'Box (k_fill)',
    frontal: 'Use a straight-on front photo with no tilt or noticeable perspective distortion.',
    trace: 'Place points in order along the silhouette, then select “Close outline”. Do not repeat the first point.',
    frame: 'Draw a box around the silhouette. This estimates area using a typical fill factor, not the traced silhouette.',
    scale: 'Enter the exact width or height of the selected silhouette. If the dimension excludes mirrors, leave them out of the selection.',
    undo: 'Undo point', clear: 'Clear outline', close: 'Close outline', reopen: 'Continue tracing',
    tooFew: 'At least three points are required.', tooMany: 'The outline can have at most 512 points.',
    small: 'The outline is too small. Use a photo where the car appears larger.',
    degenerate: 'The outline has no usable area. Remove duplicate points and trace the full silhouette.',
    intersection: 'Outline edges cross or overlap. Correct the point order.',
    range: 'Check the dimension and selection: width 1–3 m, height 0.8–3.5 m, area 0.5–10 m².',
    tireAxis: 'Tyre', tireSize: 'Tyre size, e.g. 225/55 R17', tireDia: 'Wheel Ø, m',
    tireMark: 'Tyre mode: place two points across the wheel diameter (top and bottom of the tyre in the photo) — scale comes from the tyre size.',
    result: 'Outline estimate', m: 'm', m2: 'm²',
  },
  es: {
    mode: 'Método de estimación por foto', outline: 'Contorno', box: 'Marco (k_fill)',
    frontal: 'Usa una foto tomada justo de frente, sin inclinación ni distorsión de perspectiva apreciable.',
    trace: 'Marca en orden puntos en el borde de la silueta y pulsa «Cerrar contorno». No repitas el primer punto.',
    frame: 'Dibuja un marco alrededor de la silueta. Se estima el área con un factor de ocupación típico, no con el contorno.',
    scale: 'Introduce la anchura o altura exacta de la silueta seleccionada. Si la medida no incluye los retrovisores, déjalos fuera.',
    undo: 'Quitar punto', clear: 'Borrar contorno', close: 'Cerrar contorno', reopen: 'Seguir trazando',
    tooFew: 'Se necesitan al menos tres puntos.', tooMany: 'El contorno admite un máximo de 512 puntos.',
    small: 'El contorno es demasiado pequeño. Usa una foto en la que el coche se vea más grande.',
    degenerate: 'El contorno no tiene un área válida. Quita los puntos repetidos y traza toda la silueta.',
    intersection: 'Los segmentos del contorno se cruzan o se solapan. Corrige el orden de los puntos.',
    range: 'Revisa la medida y la selección: anchura de 1–3 m, altura de 0,8–3,5 m y área de 0,5–10 m².',
    tireAxis: 'Neumático', tireSize: 'Medida del neumático, ej. 225/55 R17', tireDia: 'Ø de rueda, m',
    tireMark: 'Modo neumático: marca dos puntos en el diámetro de la rueda (arriba y abajo del neumático en la foto); la escala viene de la medida.',
    result: 'Estimación por contorno', m: 'm', m2: 'm²',
  },
};

type Method = 'outline' | 'box';
type MeasuredOutline = Extract<OutlineGeometry, { ok: true }>;
type PhotoMeasurement = { widthM: number; heightM: number; areaM2: number; method?: Method };
interface Rect { x0: number; y0: number; x1: number; y1: number }

interface PhotoAreaProps {
  bodyType: BodyTypeId;
  /** Типоразмер шин из записи поколения, если известен (T6.3). */
  tireSize?: string;
  onApply: (result: PhotoMeasurement) => void;
  onCancel: () => void;
}

const makeRect = (a: PointPx, b: PointPx): Rect => ({
  x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y),
  x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y),
});
const inRange = (value: number, [min, max]: readonly [number, number]) => value >= min && value <= max;

export function PhotoArea({ bodyType, tireSize, onApply, onCancel }: PhotoAreaProps) {
  const { t, n, locale } = useI18n();
  const copy = messages[locale];
  const [method, setMethod] = useState<Method>('outline');
  const [photo, setPhoto] = useState<{ src: string; id: number } | null>(null);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [rect, setRect] = useState<Rect | null>(null);
  const [points, setPoints] = useState<PointPx[]>([]);
  const [outline, setOutline] = useState<MeasuredOutline | null>(null);
  const [axis, setAxis] = useState<'width' | 'height' | 'tire'>('width');
  const [tirePoints, setTirePoints] = useState<PointPx[]>([]);
  const [tireText, setTireText] = useState(tireSize ?? '');
  const tireDiameterM = parseTireSize(tireText)?.diameterM ?? null;
  const [knownByMethod, setKnownByMethod] = useState<Record<Method, string>>({ outline: '', box: '1.8' });
  const known = knownByMethod[method];
  const [fileError, setFileError] = useState<'photo.errType' | 'photo.errSize' | null>(null);
  const [outlineError, setOutlineError] = useState<OutlineError | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const fileId = useRef(0);
  const drag = useRef<{ start: PointPx; pointerId: number } | null>(null);
  const knownId = useId();
  const stageHintId = useId();

  const reviseOutline = (next: PointPx[]) => {
    setPoints(next);
    setOutline(null);
    setOutlineError(null);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const id = ++fileId.current;
    if (!file.type.startsWith('image/')) {
      setFileError('photo.errType');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setFileError('photo.errSize');
      return;
    }
    setPhoto(null);
    setNatural({ w: 0, h: 0 });
    setRect(null);
    setTirePoints([]);
    drag.current = null;
    reviseOutline([]);
    setFileError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (id !== fileId.current) return;
      if (typeof reader.result === 'string') setPhoto({ src: reader.result, id });
      else setFileError('photo.errType');
    };
    reader.onerror = () => { if (id === fileId.current) setFileError('photo.errType'); };
    reader.readAsDataURL(file);
  };

  const toPixels = (event: PointerEvent<HTMLDivElement>): PointPx | null => {
    const bounds = imageRef.current?.getBoundingClientRect();
    if (!natural.w || !natural.h || !bounds?.width || !bounds.height) return null;
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    return {
      x: clamp((event.clientX - bounds.left) / bounds.width) * natural.w,
      y: clamp((event.clientY - bounds.top) / bounds.height) * natural.h,
    };
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const point = toPixels(event);
    if (!point) return;
    if (axis === 'tire') {
      setTirePoints((prev) => (prev.length >= 2 ? [point] : [...prev, point]));
      return;
    }
    if (method === 'outline') {
      if (outline) return;
      if (points.length >= MAX_OUTLINE_POINTS) setOutlineError('tooMany');
      else reviseOutline([...points, point]);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { start: point, pointerId: event.pointerId };
    setRect(makeRect(point, point));
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    const point = toPixels(event);
    if (point) setRect(makeRect(drag.current.start, point));
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    if (event.type === 'pointerup') onPointerMove(event);
    else setRect(null);
    drag.current = null;
  };

  const closeOutline = () => {
    const measured = measureFrontSilhouette(points, natural.w, natural.h);
    if (measured.ok) {
      setOutline(measured);
      setOutlineError(null);
    } else setOutlineError(measured.reason);
  };

  const hasKnownValue = known.trim() !== '';
  const compute = (): PhotoMeasurement | null => {
    try {
      if (axis === 'tire') {
        if (!tireDiameterM || tirePoints.length < 2) return null;
        const spanPx = Math.hypot(tirePoints[1].x - tirePoints[0].x, tirePoints[1].y - tirePoints[0].y);
        const base = method === 'outline'
          ? outline
          : rect && { widthPx: rect.x1 - rect.x0, heightPx: rect.y1 - rect.y0 };
        const scaled = base && scaleMeasuredBySpanPx(base, spanPx, tireDiameterM);
        if (!scaled) return null;
        const areaM2 = method === 'outline' ? scaled.areaM2 : kFillFor(bodyType) * scaled.widthM * scaled.heightM;
        if (areaM2 == null || !inRange(scaled.widthM, INPUT_LIMITS.widthM) ||
            !inRange(scaled.heightM, INPUT_LIMITS.heightM) ||
            !inRange(areaM2, INPUT_LIMITS.frontalAreaM2)) return null;
        return { widthM: scaled.widthM, heightM: scaled.heightM, areaM2, method };
      }
      if (!hasKnownValue) return null;
      const knownValueM = Number(known.replace(',', '.'));
      const dimensions = method === 'outline'
        ? outline && scaleFrontSilhouette(outline, axis, knownValueM)
        : rect && frontalAreaFromPhoto({
          boxWidthPx: rect.x1 - rect.x0, boxHeightPx: rect.y1 - rect.y0,
          knownValueM, knownAxis: axis, kFill: kFillFor(bodyType),
        });
      if (!dimensions || !inRange(dimensions.widthM, INPUT_LIMITS.widthM) ||
          !inRange(dimensions.heightM, INPUT_LIMITS.heightM) ||
          !inRange(dimensions.areaM2, INPUT_LIMITS.frontalAreaM2)) return null;
      const { widthM, heightM, areaM2 } = dimensions;
      return { widthM, heightM, areaM2, method };
    } catch {
      return null;
    }
  };

  const preview = natural.w ? compute() : null;
  const needsCalibration = method === 'outline' ? !!outline : !!rect && rect.x1 > rect.x0 && rect.y1 > rect.y0;
  const warning = method === 'outline' && outlineError ? copy[outlineError]
    : needsCalibration && hasKnownValue && !preview ? copy.range : null;
  const outlineCoords = points.map(({ x, y }) => `${x},${y}`).join(' ');

  return (
    <div className="photo-editor">
      <div className="flex-between">
        <span className="field-label">
          {t('photo.title')} <span className="unit">{t('photo.sub')}</span>
        </span>
        <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
          {t('photo.upload')}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              handleFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
      </div>

      <div className="segmented" role="group" aria-label={copy.mode}>
        {(['outline', 'box'] as const).map((next) => (
          <button key={next} type="button" className={method === next ? 'active' : ''}
            aria-pressed={method === next} onClick={() => { drag.current = null; setMethod(next); }}>
            {copy[next]}
          </button>
        ))}
      </div>
      <span className="hint" id={stageHintId}>{copy.frontal} {method === 'outline' ? copy.trace : copy.frame}</span>

      <div className="photo-stage">
        {photo ? (
          <div className="photo-trace-stage" aria-describedby={stageHintId}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove}
            onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}>
            <img key={photo.id} ref={imageRef} src={photo.src} alt={t('photo.title')} draggable={false}
              onLoad={(event) => setNatural({ w: event.currentTarget.naturalWidth, h: event.currentTarget.naturalHeight })}
              onError={() => { setPhoto(null); setNatural({ w: 0, h: 0 }); setFileError('photo.errType'); }} />
            {method === 'outline' && points.length > 0 && natural.w > 0 && (
              <svg className="photo-trace-overlay" aria-hidden="true" viewBox={`0 0 ${natural.w} ${natural.h}`}>
                {outline ? <polygon points={outlineCoords} vectorEffect="non-scaling-stroke" />
                  : <polyline points={outlineCoords} vectorEffect="non-scaling-stroke" />}
                {points.map(({ x, y }, i) => (
                  <circle key={i} cx={x} cy={y} r={Math.min(natural.w, natural.h) * 0.004}
                    vectorEffect="non-scaling-stroke" />
                ))}
              </svg>
            )}
            {tirePoints.length > 0 && natural.w > 0 && (
              <svg className="photo-trace-overlay" aria-hidden="true" viewBox={`0 0 ${natural.w} ${natural.h}`}>
                {tirePoints.length === 2 && <line x1={tirePoints[0].x} y1={tirePoints[0].y} x2={tirePoints[1].x} y2={tirePoints[1].y} vectorEffect="non-scaling-stroke" />}
                {tirePoints.map(({ x, y }, i) => (
                  <circle key={i} cx={x} cy={y} r={Math.min(natural.w, natural.h) * 0.004} vectorEffect="non-scaling-stroke" />
                ))}
              </svg>
            )}
            {method === 'box' && rect && natural.w > 0 && (
              <div className="photo-rect" style={{
                left: `${100 * rect.x0 / natural.w}%`, top: `${100 * rect.y0 / natural.h}%`,
                width: `${100 * (rect.x1 - rect.x0) / natural.w}%`, height: `${100 * (rect.y1 - rect.y0) / natural.h}%`,
              }} />
            )}
          </div>
        ) : (
          <div className="photo-empty">{t('photo.upload')}</div>
        )}
      </div>

      {method === 'outline' && natural.w > 0 && (
        <div className="btn-row">
          <button type="button" className="btn btn-sm" disabled={!points.length}
            onClick={() => reviseOutline(points.slice(0, -1))}>{copy.undo}</button>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!points.length}
            onClick={() => reviseOutline([])}>{copy.clear}</button>
          {outline ? (
            <button type="button" className="btn btn-sm" onClick={() => reviseOutline(points)}>{copy.reopen}</button>
          ) : (
            <button type="button" className="btn btn-sm" disabled={points.length < 3}
              onClick={closeOutline}>{copy.close}</button>
          )}
        </div>
      )}

      <div className="grid grid-2">
        <div className="field">
          <span className="field-label">{t('photo.axis')}</span>
          <div className="segmented" role="group" aria-label={t('photo.axis')}>
            <button type="button" className={axis === 'width' ? 'active' : ''} aria-pressed={axis === 'width'}
              onClick={() => setAxis('width')}>{t('photo.width')}</button>
            <button type="button" className={axis === 'height' ? 'active' : ''} aria-pressed={axis === 'height'}
              onClick={() => setAxis('height')}>{t('photo.height')}</button>
            <button type="button" className={axis === 'tire' ? 'active' : ''} aria-pressed={axis === 'tire'}
              onClick={() => setAxis('tire')}>{copy.tireAxis}</button>
          </div>
        </div>
        {axis === 'tire' ? (
          <div className="field">
            <label className="field-label" htmlFor={knownId}>{copy.tireSize}</label>
            <input id={knownId} className="input" type="text" value={tireText}
              placeholder="225/55 R17"
              onChange={(event) => setTireText(event.target.value)} />
            {tireDiameterM ? <span className="hint">{copy.tireDia}: {n(tireDiameterM, 3)} {copy.m}</span> : null}
          </div>
        ) : (
          <div className="field">
            <label className="field-label" htmlFor={knownId}>{t('photo.value')}</label>
            <input id={knownId} className="input" type="text" inputMode="decimal" value={known}
              onChange={(event) => {
                const value = event.target.value;
                setKnownByMethod((previous) => ({ ...previous, [method]: value }));
              }} />
          </div>
        )}
      </div>
      <span className="hint">{axis === 'tire' ? copy.tireMark : copy.scale}</span>

      {preview && (
        <div className="banner info" role="status">
          <span>
            {preview.method === 'outline'
              ? `${copy.result}: W ≈ ${n(preview.widthM, 2)} ${copy.m}, H ≈ ${n(preview.heightM, 2)} ${copy.m}, A ≈ ${n(preview.areaM2, 2)} ${copy.m2}.`
              : t('photo.result', {
                w: n(preview.widthM, 2), h: n(preview.heightM, 2), a: n(preview.areaM2, 2), k: n(kFillFor(bodyType), 2),
              })}
          </span>
        </div>
      )}
      {fileError && <span className="hint error" role="alert">{t(fileError)}</span>}
      {warning && <span className="hint error" role="alert">{warning}</span>}

      <div className="btn-row">
        <button className="btn btn-primary btn-sm" type="button" disabled={!preview}
          onClick={() => { if (preview) onApply(preview); }}>
          {t('photo.apply')}
        </button>
        <button className="btn btn-ghost btn-sm" type="button" onClick={onCancel}>
          {t('photo.cancel')}
        </button>
        <span className="hint">{t('photo.local')}</span>
      </div>
    </div>
  );
}
