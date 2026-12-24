import { ArrowDown, ArrowUp, Check, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Btn, Card, PageHeader, Segmented, Switch } from '../adminUi';
import { ACCENTS, PINNED, moveSection, type AdminPrefs } from '../adminPrefs';
import type { AdminSectionKey } from './types';

export interface NavGroup { label: string; items: Array<{ key: AdminSectionKey; label: string }> }

/** Tuỳ biến khu vực admin: giao diện (sáng/tối, màu nhấn, mật độ) và thanh bên (ẩn/hiện, thứ tự, trang mở đầu). */
export function AppearancePanel({ prefs, update, reset, groups, syncFailed }: {
  prefs: AdminPrefs;
  update: (patch: Partial<AdminPrefs>) => void;
  reset: () => void;
  groups: NavGroup[];
  syncFailed?: boolean;
}) {
  const { t } = useTranslation();
  const visible = groups.flatMap((g) => g.items).filter((i) => !prefs.hidden.includes(i.key));
  const toggle = (key: AdminSectionKey) => update({ hidden: prefs.hidden.includes(key) ? prefs.hidden.filter((k) => k !== key) : [...prefs.hidden, key] });

  return (
    <>
      <PageHeader
        description={t('adminUI.appearanceDesc')}
        actions={<Btn icon={<RotateCcw size={16} aria-hidden="true" />} onClick={reset}>{t('adminUI.appearanceReset')}</Btn>}
      />
      {syncFailed && <div className="adm-inline-error" role="alert">{t('adminUI.appearanceSyncFailed')}</div>}
      <Card title={t('adminUI.appearanceLook')}>
        <div className="adm-pref-rows">
          <div className="adm-pref-row">
            <span>{t('adminUI.appearanceTheme')}</span>
            <Segmented variant="pill" label={t('adminUI.appearanceTheme')} value={prefs.theme} onChange={(theme) => update({ theme })}
              options={(['light', 'dark', 'system'] as const).map((v) => ({ value: v, label: t(`adminUI.appearanceThemes.${v}`) }))} />
          </div>
          <div className="adm-pref-row">
            <span id="adm-pref-accent">{t('adminUI.appearanceAccent')}</span>
            <div className="adm-swatches" role="radiogroup" aria-labelledby="adm-pref-accent">
              {ACCENTS.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={prefs.accent === a} className={`adm-swatch accent-${a}`}
                  aria-label={t(`adminUI.appearanceAccents.${a}`)} title={t(`adminUI.appearanceAccents.${a}`)} onClick={() => update({ accent: a })}>
                  {prefs.accent === a && <Check size={14} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </div>
          <div className="adm-pref-row">
            <span>{t('adminUI.appearanceDensity')}</span>
            <Segmented variant="pill" label={t('adminUI.appearanceDensity')} value={prefs.density} onChange={(density) => update({ density })}
              options={(['comfortable', 'compact'] as const).map((v) => ({ value: v, label: t(`adminUI.appearanceDensities.${v}`) }))} />
          </div>
        </div>
      </Card>
      <Card title={t('adminUI.appearanceNav')} description={t('adminUI.appearanceNavDesc')}>
        <div className="adm-pref-rows">
          <label className="adm-pref-row">
            <span>{t('adminUI.appearanceHome')}</span>
            <select className="adm-select" value={prefs.home} onChange={(e) => update({ home: e.target.value as AdminSectionKey })}>
              {visible.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}
            </select>
          </label>
          {groups.map((g) => {
            const keys = g.items.map((i) => i.key);
            return (
              <div key={g.label} className="adm-pref-group">
                <p className="adm-nav-label">{g.label}</p>
                <ul className="adm-pref-nav">
                  {g.items.map((item, index) => (
                    <li key={item.key} className={prefs.hidden.includes(item.key) ? 'is-hidden' : undefined}>
                      <span className="adm-pref-nav-name">{item.label}</span>
                      <Btn size="sm" variant="ghost" disabled={index === 0} aria-label={t('adminUI.appearanceUp', { name: item.label })}
                        onClick={() => update({ order: moveSection(prefs.order, item.key, -1, keys) })} icon={<ArrowUp size={15} aria-hidden="true" />} />
                      <Btn size="sm" variant="ghost" disabled={index === g.items.length - 1} aria-label={t('adminUI.appearanceDown', { name: item.label })}
                        onClick={() => update({ order: moveSection(prefs.order, item.key, 1, keys) })} icon={<ArrowDown size={15} aria-hidden="true" />} />
                      {PINNED.includes(item.key)
                        ? <span className="adm-muted adm-pref-pinned">{t('adminUI.appearancePinned')}</span>
                        : <Switch checked={!prefs.hidden.includes(item.key)} onChange={() => toggle(item.key)} label={t('adminUI.appearanceShow', { name: item.label })} />}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
