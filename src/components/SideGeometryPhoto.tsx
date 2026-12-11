import { useEffect, useId, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import {
  isSideGeometrySegmentMeasurable,
  measureSideGeometry,
  type SideGeometryImageSize,
  type SideGeometryPoint,
  type SideGeometryValues,
} from '../core/sideGeometry';
import { useI18n } from '../i18n/I18nProvider';
import type { Locale } from '../i18n/dictionary';
import './SideGeometryPhoto.css';

export interface SideGeometryPhotoProps {
  onApply: (values: SideGeometryValues) => void;
}

const COPY = {
  ru: {
    title: 'Углы по боковому фото', upload: 'Выбрать фото', empty: 'Выберите JPG, PNG или WebP (до 8 МБ). Фото не отправляется.',
    conditions: 'Снимите машину строго сбоку на ровной площадке: держите камеру примерно на высоте середины кузова, направьте её перпендикулярно борту и отойдите подальше вместо съёмки широкоугольным объективом. Не должно быть видно передней или задней плоскости кузова. Получатся приблизительные углы: перспектива и дисторсия не исправляются, ракурс не проверяется автоматически.',
    reference: 'Контрольная горизонталь', front: 'Лобовое стекло', rear: 'Задняя линия / стекло',
    referenceHelp: 'Отметьте два конца продольной горизонтали. Можно отметить центры колёс с одной стороны, если они на одной высоте. Линия задаёт ноль углов и компенсирует поворот кадра, а не наклон камеры вверх или вниз.',
    frontHelp: 'Отметьте нижний и верхний концы видимой линии лобового стекла. Порядок не важен.',
    rearHelp: 'Отметьте два конца видимой линии заднего стекла или заднего ската кузова. Не смешивайте разные участки.',
    step: 'Отметьте точку', of: 'из', done: 'Все 6 точек отмечены. Проверьте линии и примените оценку.',
    undo: 'Убрать последнюю точку', reset: 'Сбросить точки', apply: 'Применить углы',
    type: 'Выберите фото в формате JPG, PNG или WebP.', size: 'Фото должно быть не больше 8 МБ.', decode: 'Не удалось открыть фото. Попробуйте другой файл.',
    close: 'Точки одной линии слишком близко. Выберите более отдалённую вторую точку.', loading: 'Открываем фото…',
    keyboard: 'Клавиатура: стрелки перемещают прицел (Shift — быстрее), Enter или пробел ставит точку.',
  },
  en: {
    title: 'Angles from a side photo', upload: 'Choose photo', empty: 'Choose JPG, PNG or WebP (up to 8 MB). The photo is not uploaded.',
    conditions: 'On level ground, photograph the car directly from the side. Hold the camera near mid-body height, aim it perpendicular to the side and step back rather than using a wide-angle lens. The front and rear faces of the body should not be visible. The angles are approximate: perspective and lens distortion are not corrected, and the viewpoint is not checked automatically.',
    reference: 'Horizontal reference', front: 'Windscreen', rear: 'Rear line / glass',
    referenceHelp: 'Mark both ends of a horizontal line along the car. You can use the two wheel centres on the same side if they are at the same height. This sets the zero angle and corrects image roll, not upward or downward camera tilt.',
    frontHelp: 'Mark the lower and upper ends of the visible windscreen line, in either order.',
    rearHelp: 'Mark both ends of the visible rear window line or rear body slope. Do not mix different sections.',
    step: 'Mark point', of: 'of', done: 'All 6 points marked. Check the lines and apply the estimate.',
    undo: 'Undo last point', reset: 'Reset points', apply: 'Apply angles',
    type: 'Choose a JPG, PNG or WebP photo.', size: 'The photo must be 8 MB or less.', decode: 'Could not open the photo. Try a different file.',
    close: 'The two endpoints are too close. Choose a second point farther away.', loading: 'Opening photo…',
    keyboard: 'Keyboard: arrow keys move the crosshair (Shift to move faster); Enter or Space marks a point.',
  },
  es: {
    title: 'Ángulos a partir de una foto lateral', upload: 'Elegir foto', empty: 'Elige JPG, PNG o WebP (hasta 8 MB). La foto no se envía.',
    conditions: 'Fotografía el coche de perfil en un suelo nivelado. Coloca la cámara hacia la mitad de la altura de la carrocería, apunta perpendicularmente al lateral y aléjate en vez de usar un gran angular. No deberían verse las caras delantera ni trasera de la carrocería. Los ángulos son aproximados: no se corrigen la perspectiva ni la distorsión de la lente y no se comprueba el punto de vista automáticamente.',
    reference: 'Referencia horizontal', front: 'Parabrisas', rear: 'Línea trasera / luneta',
    referenceHelp: 'Marca los dos extremos de una horizontal a lo largo del coche. Puedes usar los centros de las ruedas del mismo lado si están a la misma altura. La línea fija el ángulo cero y corrige el giro de la imagen, pero no la inclinación vertical de la cámara.',
    frontHelp: 'Marca los extremos inferior y superior de la línea visible del parabrisas, en cualquier orden.',
    rearHelp: 'Marca los extremos de la línea de la luneta o del perfil inclinado trasero. No mezcles tramos distintos.',
    step: 'Marca el punto', of: 'de', done: 'Ya están los 6 puntos. Revisa las líneas y aplica la estimación.',
    undo: 'Deshacer último punto', reset: 'Borrar puntos', apply: 'Aplicar ángulos',
    type: 'Elige una foto JPG, PNG o WebP.', size: 'La foto no debe superar los 8 MB.', decode: 'No se pudo abrir la foto. Prueba con otro archivo.',
    close: 'Los dos extremos están demasiado cerca. Elige un segundo punto más alejado.', loading: 'Abriendo la foto…',
    keyboard: 'Teclado: mueve el cursor con las flechas (Mayús para ir más rápido) y marca un punto con Intro o Espacio.',
  },
} satisfies Record<Locale, Record<string, string>>;

type Labels = (typeof COPY)[Locale];
const ACCEPT = 'image/jpeg,image/png,image/webp';
const MAX_BYTES = 8 * 1024 * 1024;
const PAIRS = ['reference', 'front', 'rear'] as const;

function overlayPosition(point: SideGeometryPoint, size: SideGeometryImageSize) {
  return { left: `${point.x / size.width * 100}%`, top: `${point.y / size.height * 100}%` };
}

export function SideGeometryPhoto({ onApply }: SideGeometryPhotoProps) {
  const { locale } = useI18n();
  const labels = COPY[locale];
  const titleId = useId();
  const [selection, setSelection] = useState<{ file: File; version: number } | null>(null);
  const [fileError, setFileError] = useState<'type' | 'size' | null>(null);

  function selectPhoto(file: File | undefined) {
    if (!file) return;
    if (file.type ? !ACCEPT.split(',').includes(file.type) : !/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setFileError('type');
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileError('size');
      return;
    }
    setFileError(null);
    setSelection((previous) => ({ file, version: (previous?.version ?? 0) + 1 }));
  }

  return (
    <section className="photo-editor side-geometry" aria-labelledby={titleId}>
      <div className="side-geometry__toolbar">
        <span className="field-label" id={titleId}>{labels.title}</span>
        <label className="btn btn-sm side-geometry__upload">
          {labels.upload}
          <input
            className="sr-only"
            type="file"
            accept={`${ACCEPT},.jpg,.jpeg,.png,.webp`}
            onChange={(event) => {
              selectPhoto(event.currentTarget.files?.[0]);
              event.currentTarget.value = '';
            }}
          />
        </label>
      </div>
      <p className="side-geometry__note">{labels.conditions}</p>
      <p className="side-geometry__note">{labels.empty}</p>
      {fileError && <p className="side-geometry__error" role="alert">{labels[fileError]}</p>}
      {selection && (
        <PhotoMarker key={selection.version} file={selection.file} labels={labels} onApply={onApply} />
      )}
    </section>
  );
}

function PhotoMarker({ file, labels, onApply }: SideGeometryPhotoProps & { file: File; labels: Labels }) {
  const { n } = useI18n();
  const stepId = useId();
  const keyboardId = useId();
  const [src, setSrc] = useState<string>();
  const [size, setSize] = useState<SideGeometryImageSize>();
  const [decodeError, setDecodeError] = useState(false);
  const [shortSegment, setShortSegment] = useState(false);
  const [points, setPoints] = useState<SideGeometryPoint[]>([]);
  const [cursor, setCursor] = useState<SideGeometryPoint>();

  useEffect(() => {
    // The deployed image CSP allows data: but not blob: URLs.
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setSrc(reader.result);
      else setDecodeError(true);
    };
    reader.onerror = () => setDecodeError(true);
    reader.readAsDataURL(file);
    return () => {
      reader.onload = null;
      reader.onerror = null;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [file]);

  if (decodeError) return <p className="side-geometry__error" role="alert">{labels.decode}</p>;

  const pair = PAIRS[Math.floor(points.length / 2)];
  const measured = size && measureSideGeometry(points, size);
  const result = measured && {
    windscreenDeg: Math.round(measured.windscreenDeg * 10) / 10,
    rearSlopeDeg: Math.round(measured.rearSlopeDeg * 10) / 10,
  };
  const displayAngle = (angle: number) => `${n(angle, 1)}°`;

  function mark(point: SideGeometryPoint, imageSize: SideGeometryImageSize) {
    if (points.length >= 6) return;
    if (points.length % 2 === 1 && !isSideGeometrySegmentMeasurable(points[points.length - 1], point, imageSize)) {
      setShortSegment(true);
      return;
    }
    setShortSegment(false);
    setPoints([...points, point]);
  }

  function click(event: MouseEvent<HTMLImageElement>) {
    if (!size) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    if (!width || !height) return;
    const fx = (event.clientX - left) / width;
    const fy = (event.clientY - top) / height;
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return;
    setCursor(undefined);
    mark({ x: fx * size.width, y: fy * size.height }, size);
  }

  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!size) return;
    const position = cursor ?? { x: size.width / 2, y: size.height / 2 };
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (pair && !event.repeat) {
        setCursor(position);
        mark(position, size);
      }
      return;
    }
    const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!pair || !Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    const [dx, dy] = directions[event.key];
    const { width, height } = event.currentTarget.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;
    const step = event.shiftKey ? 10 : 1;
    setCursor({
      x: Math.max(0, Math.min(size.width, position.x + dx * step * size.width / width)),
      y: Math.max(0, Math.min(size.height, position.y + dy * step * size.height / height)),
    });
  }

  function clearPoints(all = false) {
    setShortSegment(false);
    setPoints(all ? [] : points.slice(0, -1));
    if (all) setCursor(undefined);
  }

  function finish() {
    if (result) onApply(result);
  }

  return (
    <>
      {size ? (
        <>
          <ol className="side-geometry__legend">
            {PAIRS.map((name, index) => (
              <li key={name} data-pair={name} aria-current={pair === name ? 'step' : undefined}>
                <span aria-hidden="true">{index * 2 + 1}–{index * 2 + 2}</span> {labels[name]}
              </li>
            ))}
          </ol>
          <p id={stepId} className="side-geometry__note" role="status">
            {pair ? <><strong>{labels.step} {points.length + 1} {labels.of} 6.</strong> {labels[`${pair}Help`]}</> : labels.done}
          </p>
        </>
      ) : <p className="side-geometry__note" role="status">{labels.loading}</p>}
      <div
        className="side-geometry__stage"
        role={size ? 'group' : undefined}
        aria-label={size ? labels.title : undefined}
        aria-describedby={size ? (pair ? `${stepId} ${keyboardId}` : stepId) : undefined}
        tabIndex={size && pair ? 0 : undefined}
        data-marking={size && pair ? '' : undefined}
        onKeyDown={keyDown}
        onBlur={() => setCursor(undefined)}
      >
        {src && (
          <img
            src={src}
            alt={labels.title}
            draggable={false}
            onClick={click}
            onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
              if (naturalWidth && naturalHeight) setSize({ width: naturalWidth, height: naturalHeight });
              else setDecodeError(true);
            }}
            onError={() => setDecodeError(true)}
          />
        )}
        {size && (
          <div className="side-geometry__overlay" aria-hidden="true">
            <svg viewBox={`0 0 ${size.width} ${size.height}`} preserveAspectRatio="none">
              {PAIRS.map((name, index) => {
                const a = points[index * 2];
                const b = points[index * 2 + 1];
                if (!a || !b) return null;
                const coords = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
                return (
                  <g data-pair={name} key={name}>
                    <line {...coords} className="side-geometry__line-outline" vectorEffect="non-scaling-stroke" />
                    <line {...coords} className="side-geometry__line" vectorEffect="non-scaling-stroke" />
                  </g>
                );
              })}
            </svg>
            {points.map((point, index) => (
              <span className="side-geometry__point" data-pair={PAIRS[Math.floor(index / 2)]} key={index} style={overlayPosition(point, size)}>{index + 1}</span>
            ))}
            {pair && <span className="side-geometry__cursor" style={cursor ? overlayPosition(cursor, size) : { left: '50%', top: '50%' }} />}
          </div>
        )}
      </div>
      {size && pair && <p id={keyboardId} className="side-geometry__note">{labels.keyboard}</p>}
      {shortSegment && <p className="side-geometry__error" role="alert">{labels.close}</p>}
      {result && (
        <dl className="side-geometry__result">
          <div><dt>{labels.front}</dt><dd>{displayAngle(result.windscreenDeg)}</dd></div>
          <div><dt>{labels.rear}</dt><dd>{displayAngle(result.rearSlopeDeg)}</dd></div>
        </dl>
      )}
      {size && (
        <div className="side-geometry__toolbar">
          <button type="button" className="btn btn-sm" disabled={!points.length} onClick={() => clearPoints()}>{labels.undo}</button>
          <button type="button" className="btn btn-sm" disabled={!points.length} onClick={() => clearPoints(true)}>{labels.reset}</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={!result} onClick={finish}>{labels.apply}</button>
        </div>
      )}
    </>
  );
}
