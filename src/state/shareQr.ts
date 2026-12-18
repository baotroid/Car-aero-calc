import qrcode from 'qrcode-generator';

/**
 * QR-код ссылки «Поделиться» (T6.4). Генерируется локально в браузере
 * из готовой ссылки с параметрами; внешние сервисы не вызываются.
 * Возвращает SVG-строку с тихой зоной, либо null для пустого/слишком
 * длинного текста.
 */
export function qrSvgForLink(text: string): string | null {
  if (!text.trim()) return null;
  try {
    const qr = qrcode(0, 'M');
    qr.addData(text, 'Byte');
    qr.make();
    const count = qr.getModuleCount();
    const quiet = 4;
    const size = count + quiet * 2;
    let d = '';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="QR"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  } catch {
    return null;
  }
}
