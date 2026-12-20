import { useI18n } from '../i18n/I18nProvider';
import { AreaDiagram } from './AreaDiagram';
import { AeroMark } from './AeroMark';

export function MethodPage() {
  const { t } = useI18n();

  return (
    <div className="grid" style={{ gap: 18 }}>
      <section className="hero hero-method">
        <div className="hero-copy">
          <span className="eyebrow">{t('method.eyebrow')}</span>
          <h1>{t('method.title')}</h1>
          <p>{t('method.lead')}</p>
        </div>
        <div className="hero-art" aria-hidden>
          <AeroMark width={440} height={162} decorative />
        </div>
      </section>

      <div className="method-list">
        <div className="method-item">
          <h3>{t('method.s1.title')}</h3>
          <p>{t('method.s1.body')}</p>
          <div className="formula">{t('method.s1.formula')}</div>
          <p className="hint">{t('method.s1.note')}</p>
        </div>

        <div className="method-item">
          <h3>{t('method.s2.title')}</h3>
          <p>{t('method.s2.body')}</p>
          <div className="formula">A ≈ k_fill · W · H</div>
          <AreaDiagram />
          <p>{t('method.s2.note')}</p>
        </div>

        <div className="method-item">
          <h3>{t('method.s3.title')}</h3>
          <p>{t('method.s3.body')}</p>
          <div className="formula">{t('method.s3.formula')}</div>
          <p>{t('method.s3.note')}</p>
        </div>

        <div className="method-item">
          <h3>{t('method.s4.title')}</h3>
          <div className="formula">{`F_d = ½ · ρ · C_d · A · v²   [N]
P_d = F_d · v = ½ · ρ · C_d · A · v³   [W]`}</div>
          <p>{t('method.s4.body')}</p>
        </div>

        <div className="method-item">
          <h3>{t('method.s5.title')}</h3>
          <div className="formula">{`F_r = C_r · m · g · cos α
F_s = m · g · sin α
F_tot = F_d + F_r + F_s
P_wheel = F_tot · v`}</div>
          <p>{t('method.s5.body')}</p>
        </div>

        <div className="method-item">
          <h3>{t('method.s6.title')}</h3>
          <div className="formula">{`ICE: L/100km = (P_wheel[kW] / (η_tr · η_eng · v[km/h])) · (3.6·10⁶ / (H_u · ρ_fuel)) · 100
EV:  kWh/100km = (P_wheel[W] / (η_ev · v[km/h])) · 100 / 1000`}</div>
          <p>{t('method.s6.body')}</p>
          <div className="formula">{t('method.s6.share')}</div>
        </div>

        <div className="method-item">
          <h3>{t('method.s7.title')}</h3>
          <p>{t('method.s7.body')}</p>
          <div className="formula">{`P_avail(v) = v · (½·ρ·C_d·A·v² + C_r·m·g·cos α + m·g·sin α)`}</div>
          <p>{t('method.s7.note')}</p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{t('method.assumptions.title')}</h2>
            <p>{t('method.assumptions.sub')}</p>
          </div>
        </div>
        <ul className="soft list">
          {[1, 2, 3, 4, 5, 6].map((index) => (
            <li key={index}>{t(`method.assumptions.${index}`)}</li>
          ))}
        </ul>
      </section>

    </div>
  );
}
