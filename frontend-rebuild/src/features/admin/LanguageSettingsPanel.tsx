import { useTranslation } from 'react-i18next';
import { Lock, Sparkles } from 'lucide-react';
import { MANAGED_LANGUAGES, toggleManagedLanguage, useEnabledLanguages } from '@/i18n/languageSettings';
import { getCachedBundle } from '@/i18n/geminiTranslator';
import { LanguageFlag, LanguageSwitcher } from '@/shared/LanguageSwitcher';
import { Badge, PageHeader, Switch } from './adminUi';

export function LanguageSettingsPanel() {
  const { t } = useTranslation();
  const enabled = useEnabledLanguages();

  return (
    <>
      <PageHeader
        title={t('admin.languages')}
        description={t('admin.langSettingsDesc')}
        actions={
          <div className="adm-preview-box">
            <span>{t('admin.langPreview')}</span>
            {enabled.length > 1 ? <LanguageSwitcher /> : <small>{t('admin.langHiddenOnlyVi')}</small>}
          </div>
        }
      />

      <div className="adm-lang-grid">
        {MANAGED_LANGUAGES.map((lang) => {
          const isOn = enabled.includes(lang.code);
          const locked = Boolean(lang.required);
          const isCached = lang.code === 'vi' || Boolean(getCachedBundle(lang.code));
          return (
            <article key={lang.code} className={`adm-lang ${isOn ? 'on' : ''}`}>
              <div className="adm-lang-head">
                <LanguageFlag code={lang.code} size={32} />
                <div className="adm-lang-name">
                  <strong>{lang.nameVi} <span>({lang.code.toUpperCase()})</span></strong>
                  <small>{lang.nameNative}</small>
                </div>
                {locked ? (
                  <Badge tone="info" dot={false}><Lock size={12} aria-hidden="true" /> {t('admin.langDefaultBadge')}</Badge>
                ) : (
                  <Switch
                    checked={isOn}
                    onChange={() => toggleManagedLanguage(lang.code)}
                    label={`${isOn ? t('admin.langDisabled') : t('admin.langEnabled')} ${lang.nameVi}`}
                  />
                )}
              </div>
              <div className="adm-lang-foot">
                <Badge tone={isOn ? 'success' : 'neutral'}>{isOn ? t('admin.langEnabled') : t('admin.langDisabled')}</Badge>
                <span className={isCached ? 'cached' : ''}>
                  <Sparkles size={12} aria-hidden="true" />
                  {lang.code === 'vi' ? t('admin.langSourceLabel') : isCached ? t('admin.langCachedLabel') : t('admin.langDynamicLabel')}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
