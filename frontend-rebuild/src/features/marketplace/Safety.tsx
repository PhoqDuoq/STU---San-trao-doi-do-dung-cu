import { Link } from 'react-router-dom';
import { PackageCheck, ShoppingBag, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function SafetyPage() {
  const { t } = useTranslation();
  return (
    <>
      <section className="help-hero">
        <div className="container">
          <ShieldCheck size={36} aria-hidden="true" />
          <h1>{t('safety.title')}</h1>
          <p>{t('safety.subtitle')}</p>
        </div>
      </section>
      <div className="container help-body">
        <div className="help-paths">
          <a href="#seller-help">
            <PackageCheck size={36} aria-hidden="true" />
            <span>
              <h2>{t('safety.sellerTitle')}</h2>
              <p>{t('safety.sellerDesc')}</p>
            </span>
          </a>
          <a href="#buyer-help">
            <ShoppingBag size={36} aria-hidden="true" />
            <span>
              <h2>{t('safety.buyerTitle')}</h2>
              <p>{t('safety.buyerDesc')}</p>
            </span>
          </a>
        </div>
        <section className="help-faq">
          <h2>{t('safety.faqTitle')}</h2>
          <div className="help-faq-grid">
            <div id="buyer-help">
              <h3>{t('safety.forBuyers')}</h3>
              <details>
                <summary>{t('safety.q1')}</summary>
                <p>{t('safety.a1')}</p>
              </details>
              <details>
                <summary>{t('safety.q2')}</summary>
                <p>{t('safety.a2')}</p>
              </details>
              <details>
                <summary>{t('safety.q3')}</summary>
                <p>{t('safety.a3')}</p>
              </details>
            </div>
            <div id="seller-help">
              <h3>{t('safety.forSellers')}</h3>
              <details>
                <summary>{t('safety.q4')}</summary>
                <p>{t('safety.a4')}</p>
              </details>
              <details>
                <summary>{t('safety.q5')}</summary>
                <p>{t('safety.a5')}</p>
              </details>
              <details>
                <summary>{t('safety.q6')}</summary>
                <p>{t('safety.a6')}</p>
              </details>
            </div>
          </div>
        </section>
        <Link className="button primary" to="/listings">
          {t('safety.continueExplore')}
        </Link>
      </div>
    </>
  );
}
