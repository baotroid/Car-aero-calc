import frontalArea from '../assets/frontal-area.svg';
import { useI18n } from '../i18n/I18nProvider';

/** A generic frontal projection with the hatched area A and a W × H bounding box. */
export function AreaDiagram() {
  const { t } = useI18n();
  return (
    <figure className="area-diagram">
      <img src={frontalArea} alt="" width={642} height={438} />
      <figcaption className="hint">{t('method.s2.caption')}</figcaption>
    </figure>
  );
}
