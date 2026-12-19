import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { buildShareLink, encodeShareParams } from '../state/shareUrl';
import { qrSvgForLink } from '../state/shareQr';
import { copyToClipboard } from '../state/clipboard';
import { useI18n } from '../i18n/I18nProvider';
import type { Locale } from '../i18n/dictionary';
import { aeroText } from '../i18n/aeroGeometry';
import type { CalcResult, VehicleParams } from '../core/types';
import { FUEL_TYPES } from '../core/constants';
import './ShareActions.css';

interface ShareLabels {
  close: string;
  sections: string;
  textTab: string;
  linkTab: string;
  preview: string;
  summary: string;
  link: string;
  manualHint: string;
  manualCopy: string;
  pngUnavailable: string;
  dialogUnavailable: string;
}

const SHARE_LABELS = {
  ru: {
    close: 'Закрыть',
    sections: 'Разделы диалога', textTab: 'Текст', linkTab: 'Ссылка',
    preview: 'Предпросмотр карточки результата в PNG',
    summary: 'Текстовая сводка',
    link: 'Ссылка с параметрами',
    manualHint: 'Текст и ссылку также можно выделить и скопировать вручную.',
    manualCopy: 'Автокопирование недоступно. Скопируйте выделенное через Ctrl+C, ⌘C или меню выделения.',
    pngUnavailable: 'Не удалось создать PNG. Сводку и ссылку по-прежнему можно скопировать.',
    dialogUnavailable: 'Не удалось открыть диалог «Поделиться».',
  },
  en: {
    close: 'Close',
    sections: 'Dialog sections', textTab: 'Text', linkTab: 'Link',
    preview: 'Preview of the PNG result card',
    summary: 'Text summary',
    link: 'Link with calculation parameters',
    manualHint: 'You can also select and copy the text and link manually.',
    manualCopy: 'Automatic copying is unavailable. Use Ctrl+C, ⌘C, or the selection menu to copy the selected content.',
    pngUnavailable: 'Could not create the PNG. You can still copy the summary and link.',
    dialogUnavailable: 'Could not open the share dialog.',
  },
  es: {
    close: 'Cerrar',
    sections: 'Secciones del diálogo', textTab: 'Texto', linkTab: 'Enlace',
    preview: 'Vista previa de la tarjeta de resultados en PNG',
    summary: 'Resumen en texto',
    link: 'Enlace con los parámetros',
    manualHint: 'También puede seleccionar y copiar el texto y el enlace manualmente.',
    manualCopy: 'La copia automática no está disponible. Copie la selección con Ctrl+C, ⌘C o el menú de selección.',
    pngUnavailable: 'No se pudo crear el PNG. Aún puede copiar el resumen y el enlace.',
    dialogUnavailable: 'No se pudo abrir el diálogo para compartir.',
  },
} satisfies Record<Locale, ShareLabels>;

type CopyTarget = 'text' | 'link';

interface ShareActionsProps {
  params: VehicleParams;
  result: CalcResult;
  notify: (message: string) => void;
}

/** Карточка «Поделиться»: canvas → PNG, ссылка с параметрами, текстовая сводка. */
export function ShareActions({ params, result, notify }: ShareActionsProps) {
  const { locale, t, n } = useI18n();
  const labels = SHARE_LABELS[locale];
  const id = useId();
  const openerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const targetRefs = useRef<Partial<Record<'png' | CopyTarget, HTMLDivElement | null>>>({});
  const jumpTo = (key: 'png' | CopyTarget) => {
    const target = targetRefs.current[key];
    const body = bodyRef.current;
    if (!target || !body) return;
    body.scrollBy({ top: target.getBoundingClientRect().top - body.getBoundingClientRect().top - 8, behavior: 'instant' });
    target.focus({ preventScroll: true });
  };
  const textRef = useRef<HTMLTextAreaElement>(null);
  const linkRef = useRef<HTMLTextAreaElement>(null);
  const copyAttempt = useRef(0);
  const [copyStatus, setCopyStatus] = useState<{ target: CopyTarget; copied: boolean } | null>(null);
  const [pngUrl, setPngUrl] = useState<string | null>(null);
  const isFile = window.location.protocol === 'file:';
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)$/.test(window.location.hostname);

  const link = useMemo(() => {
    if (!isFile) return buildShareLink(params);
    // У file:// origin равен «null»; сохраняем абсолютный путь к локальной странице.
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = `p=${encodeShareParams(params)}`;
    return url.href;
  }, [isFile, params]);

  const title = [params.brand, params.model, params.trim, params.year].filter(Boolean).join(' ') || t('result.defaultTitle');
  const sourceText = result.cdEstimate
    ? (result.cdEstimate.geometryPrediction ? aeroText[locale].predicted : aeroText[locale].baseScenario)
    : result.cdSource === 'manufacturer'
      ? t('source.passport')
      : t('source.manual');

  const displayedCd = result.cdEstimate ? `≈ ${n(result.cd, 2)}` : n(result.cd, 3);
  const consumptionText =
    result.consumption.iceL100 != null
      ? `${n(result.consumption.iceL100, 2)} ${t('unit.l100')}`
      : result.consumption.evKwh100 != null
        ? `${n(result.consumption.evKwh100, 1)} ${t('unit.kwh100')}`
        : t('share.textDash');

  const text = useMemo(
    () =>
      [
        t('share.textHeader', { car: title }),
        t('share.textCd', { cd: displayedCd, source: sourceText }),
        t('share.textGeometry', { area: n(result.areaM2, 2), rho: n(result.rho, 3) }),
        t('share.textForces', {
          speed: n(result.speedKmh, 0),
          fd: n(result.forces.dragN, 0),
          pd: n(result.forces.aeroPowerW / 1000, 1),
        }),
        t('share.textShare', { share: n(result.shares.aeroPct, 0) }),
        t('share.textCons', { cons: consumptionText }),
        result.vmax.speedKmh != null
          ? t('share.textVmax', { vmax: n(result.vmax.speedKmh, 0) })
          : `${t('kpi.vmax')}: ${t('share.textDash')}`,
      ].join('\n'),
    [t, n, title, result, sourceText, displayedCd, consumptionText],
  );

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const drawn = drawCard(canvas, {
        title,
        subtitle: `${sourceText} · A = ${n(result.areaM2, 2)} ${t('unit.m2')} · ρ = ${n(result.rho, 3)} ${t('unit.kgm3')}`,
        cd: displayedCd,
        sourceLabel:
          result.cdSource === 'manufacturer'
            ? t('source.passport')
            : result.cdSource === 'manual'
              ? t('source.manual')
              : t('source.estimate'),
        rows: [
          [t('kpi.drag'), `${n(result.forces.dragN, 0)} ${t('unit.n')}`],
          [t('kpi.aeroPower'), `${n(result.forces.aeroPowerW / 1000, 1)} ${t('unit.kw')}`],
          [t('kpi.consumption'), consumptionText],
          [t('kpi.share'), `${n(result.shares.aeroPct, 0)} %`],
          [t('kpi.vmax'), result.vmax.speedKmh != null ? `${n(result.vmax.speedKmh, 0)} ${t('unit.kmh')}` : t('share.textDash')],
        ],
        cardTitle: t('share.cardTitle'),
        cardCd: t('share.cardCd'),
        footer: t('share.cardFooter'),
        brand: t('app.name'),
        bodyLine: `${t(`body.${params.bodyType}`)} · ${n(params.massKg, 0)} ${t('unit.kg')} · ${n(result.speedKmh, 0)} ${t('unit.kmh')}`,
        fuelOrEv:
          params.powertrain === 'ev'
            ? `${t('result.ev')}${params.ratedPowerKw ? ` · ${n(params.ratedPowerKw, 0)} ${t('unit.kw')}` : ''}`
            : `${params.powertrain === 'hybrid' ? t('confirm.hybrid') : t('result.ice')} · ${t(`fuel.${params.fuel}`)}${params.ratedPowerKw ? ` · ${n(params.ratedPowerKw, 0)} ${t('unit.kw')}` : ''} (${FUEL_TYPES[params.fuel].densityKgPerL} kg/L)`,
      });
      const url = drawn ? canvas.toDataURL('image/png') : '';
      setPngUrl(url.startsWith('data:image/png;') ? url : null);
    } catch {
      setPngUrl(null);
    }
  }, [params, result, t, n, title, sourceText, displayedCd, consumptionText]);

  const openDialog = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    copyAttempt.current += 1;
    setCopyStatus(null);
    try {
      dialog.showModal();
      bodyRef.current?.scrollTo({ top: 0 });
    } catch {
      notify(labels.dialogUnavailable);
    }
  };

  const restoreFocus = () => {
    if (!dialogRef.current?.open) openerRef.current?.focus();
  };

  const copy = async (target: CopyTarget) => {
    const field = (target === 'text' ? textRef : linkRef).current;
    if (!field) return;
    const attempt = ++copyAttempt.current;
    const isCurrent = () => copyAttempt.current === attempt && dialogRef.current?.open;
    setCopyStatus(null);
    // Сначала clipboard API, затем запасной путь (execCommand) — работает и без фокуса окна.
    const copied = await copyToClipboard(() => (target === 'text' ? textRef : linkRef).current);
    if (!isCurrent()) return;
    if (!copied) {
      field.focus();
      field.select();
    }
    setCopyStatus({ target, copied });
  };

  const statusMessage = (target: CopyTarget) => {
    if (copyStatus?.target !== target) return '';
    if (!copyStatus.copied) return labels.manualCopy;
    return t(target === 'text' ? 'share.copiedText' : 'share.copiedLink');
  };

  const qrSvg = useMemo(() => qrSvgForLink(link), [link]);

  const filename = `aero-${(params.brand || 'car').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${result.cd.toFixed(3)}.png`;

  return (
    <>
      <button
        ref={openerRef}
        className="btn btn-primary"
        type="button"
        aria-haspopup="dialog"
        aria-controls={`${id}-dialog`}
        onClick={openDialog}
      >
        {t('share.native')}
      </button>

      <dialog
        ref={dialogRef}
        id={`${id}-dialog`}
        className="share-dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
        onClose={restoreFocus}
      >
        <header className="share-dialog__header">
          <div>
            <h2 id={`${id}-title`}>{t('share.title')}</h2>
            <p id={`${id}-description`}>{t('share.sub')}</p>
          </div>
          <button className="btn" type="button" onClick={() => dialogRef.current?.close()}>
            {labels.close}
          </button>
        </header>

        <nav className="share-dialog__sections" aria-label={labels.sections}>
          {(['png', 'text', 'link'] as const).map((key) => (
            <button type="button" className="btn btn-sm" key={key} onClick={() => jumpTo(key)}>
              {key === 'png' ? 'PNG' : key === 'text' ? labels.textTab : labels.linkTab}
            </button>
          ))}
        </nav>
        <div className="share-dialog__body" ref={bodyRef}>
          <div className="share-dialog__png" tabIndex={-1} ref={(node) => { targetRefs.current.png = node; }}>
            {pngUrl ? (
              <>
                <img src={pngUrl} className="share-dialog__preview" alt={labels.preview} width={1200} height={630} />
                <a className="btn btn-primary" href={pngUrl} download={filename}>
                  {t('share.download')}
                </a>
              </>
            ) : (
              <p className="banner warn">{labels.pngUnavailable}</p>
            )}
          </div>

          <p id={`${id}-manual`} className="share-dialog__hint">{labels.manualHint}</p>

          <div className="share-dialog__field" tabIndex={-1} ref={(node) => { targetRefs.current.text = node; }}>
            <label htmlFor={`${id}-text`}>{labels.summary}</label>
            <textarea id={`${id}-text`} ref={textRef} value={text} readOnly rows={7} aria-describedby={`${id}-manual`} />
            <button className="btn" type="button" onClick={() => void copy('text')}>
              {t('share.copyText')}
            </button>
            <p className="share-dialog__status" role="status">{statusMessage('text')}</p>
          </div>

          <div className="share-dialog__field" tabIndex={-1} ref={(node) => { targetRefs.current.link = node; }}>
            <label htmlFor={`${id}-link`}>{labels.link}</label>
            <textarea id={`${id}-link`} ref={linkRef} value={link} readOnly rows={3} aria-describedby={`${id}-manual`} />
            <button className="btn" type="button" onClick={() => void copy('link')}>
              {t('share.copyLink')}
            </button>
            {qrSvg ? (
              <figure className="share-qr" style={{ margin: '10px 0 0', maxWidth: 240 }}>
                <div dangerouslySetInnerHTML={{ __html: qrSvg }} />
                <figcaption className="hint">{t('share.qrCaption')}</figcaption>
              </figure>
            ) : null}
            <p className="share-dialog__status" role="status">{statusMessage('link')}</p>
          </div>

          {isFile || isLocal ? (
            <p className="banner warn">
              {isFile ? t('share.fileNote') : t('share.localNote', { origin: window.location.origin })}
            </p>
          ) : null}
        </div>
      </dialog>
    </>
  );
}

interface CardData {
  title: string;
  subtitle: string;
  cd: string;
  sourceLabel: string;
  rows: Array<[string, string]>;
  cardTitle: string;
  cardCd: string;
  footer: string;
  brand: string;
  bodyLine: string;
  fuelOrEv: string;
}

function drawCard(canvas: HTMLCanvasElement, data: CardData) {
  const W = 1200;
  const H = 630;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0a1424');
  bg.addColorStop(0.5, '#0b1526');
  bg.addColorStop(1, '#121c33');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(210, -60, 40, 210, -60, 520);
  glow.addColorStop(0, 'rgba(56,189,248,0.34)');
  glow.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(1050, 520, 40, 1050, 520, 460);
  glow2.addColorStop(0, 'rgba(167,139,250,0.24)');
  glow2.addColorStop(1, 'rgba(167,139,250,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  roundRect(ctx, 48, 42, W - 96, H - 84, 28);
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const font = (weight: number | string, size: number) =>
    `${weight} ${size}px Inter, 'Segoe UI', system-ui, -apple-system, sans-serif`;

  ctx.fillStyle = '#7dd3fc';
  ctx.font = font(700, 20);
  ctx.fillText(clip(ctx, data.cardTitle, W - 200), 88, 104);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = font(700, 44);
  ctx.fillText(clip(ctx, data.title, W - 200), 88, 164);

  ctx.fillStyle = '#94a3b8';
  ctx.font = font(500, 20);
  ctx.fillText(clip(ctx, data.subtitle, W - 200), 88, 202);

  roundRect(ctx, 88, 238, 380, 250, 24);
  ctx.fillStyle = 'rgba(56,189,248,0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = font(600, 18);
  ctx.fillText(clip(ctx, data.cardCd, 332), 116, 280);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = font(700, data.cd.startsWith('≈') ? 88 : 112);
  ctx.fillText(data.cd, 112, 384, 328);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = font(600, 19);
  ctx.fillText(clip(ctx, data.sourceLabel, 320), 116, 418);

  ctx.fillStyle = '#94a3b8';
  ctx.font = font(500, 17);
  ctx.fillText(clip(ctx, data.bodyLine, 320), 116, 448);
  ctx.fillText(clip(ctx, data.fuelOrEv, 320), 116, 472);

  let y = 272;
  for (const [label, value] of data.rows) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = font(500, 20);
    ctx.fillText(clip(ctx, label, 330), 522, y);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = font(700, 29);
    ctx.textAlign = 'right';
    ctx.fillText(clip(ctx, value, 250), W - 96, y + 2);
    ctx.textAlign = 'left';
    // Разделитель — сразу под строкой текста (базовая линия + 18), а не между строками.
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(522, y + 18);
    ctx.lineTo(W - 96, y + 18);
    ctx.stroke();
    y += 58;
  }

  ctx.fillStyle = 'rgba(148,163,184,0.9)';
  ctx.font = font(500, 16);
  ctx.fillText(clip(ctx, data.footer, W - 260), 88, H - 62);
  ctx.fillStyle = '#38bdf8';
  ctx.font = font(600, 17);
  ctx.textAlign = 'right';
  ctx.fillText(data.brand.toLowerCase(), W - 88, H - 62);
  ctx.textAlign = 'left';
  return true;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clip(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 3 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}
