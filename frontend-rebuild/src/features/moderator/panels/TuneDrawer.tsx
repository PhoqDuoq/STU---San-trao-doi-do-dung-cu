import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, Check } from 'lucide-react';
import { Btn, Modal, Segmented, Switch } from '@/features/admin/adminUi';
import { LOOK, moveBlock, type ModPrefs } from '../moderatorPrefs';

/** Ngăn tuỳ biến trượt từ bên phải; mỗi thay đổi áp dụng và lưu ngay. */
export function TuneDrawer({ open, onClose, prefs, update, reset, syncFailed }: {
  open: boolean;
  onClose: () => void;
  prefs: ModPrefs;
  update: (patch: Partial<ModPrefs>) => void;
  reset: () => void;
  syncFailed?: boolean;
}) {
  const { t } = useTranslation();
  const seg = <K extends 'theme' | 'density' | 'nav'>(key: K, labelKey: string) => (
    <fieldset className="adm-tune-set">
      <legend>{t(labelKey)}</legend>
      <Segmented variant="pill" label={t(labelKey)} value={prefs[key]} onChange={(v) => update({ [key]: v } as Partial<ModPrefs>)}
        options={(LOOK[key] as readonly string[]).map((v) => ({ value: v as ModPrefs[K], label: t(`moderator.look.${key}.${v}` as string) }))} />
    </fieldset>
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="drawer"
      title={t('moderator.tuneTitle')}
      footer={(
        <>
          <Btn onClick={reset}>{t('moderator.tuneReset')}</Btn>
          <Btn variant="primary" onClick={onClose}>{t('moderator.tuneDone')}</Btn>
        </>
      )}
    >
      <div className="adm-tune">
        {syncFailed && <div className="adm-inline-error" role="alert">{t('adminUI.appearanceSyncFailed')}</div>}
        {seg('theme', 'adminUI.appearanceTheme')}
        <fieldset className="adm-tune-set">
          <legend id="mod-accent">{t('adminUI.appearanceAccent')}</legend>
          <div className="adm-swatches" role="radiogroup" aria-labelledby="mod-accent">
            {LOOK.accent.map((a) => (
              <button key={a} type="button" role="radio" aria-checked={prefs.accent === a} className={`adm-swatch accent-${a}`}
                aria-label={t(`adminUI.appearanceAccents.${a}`)} title={t(`adminUI.appearanceAccents.${a}`)} onClick={() => update({ accent: a })}>
                {prefs.accent === a && <Check size={14} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </fieldset>
        {seg('density', 'adminUI.appearanceDensity')}
        {seg('nav', 'moderator.look.navLabel')}
        <fieldset className="adm-tune-set">
          <legend>{t('moderator.blocksLabel')}</legend>
          <ul className="adm-pref-nav">
            {prefs.blocks.map((b, i) => {
              const name = t(`moderator.blocks.${b.id}`);
              return (
                <li key={b.id} className={b.on ? undefined : 'is-hidden'}>
                  <span className="adm-pref-nav-name">{name}</span>
                  <Btn size="sm" variant="ghost" disabled={i === 0} aria-label={t('adminUI.appearanceUp', { name })}
                    onClick={() => update({ blocks: moveBlock(prefs.blocks, b.id, -1) })} icon={<ArrowUp size={15} aria-hidden="true" />} />
                  <Btn size="sm" variant="ghost" disabled={i === prefs.blocks.length - 1} aria-label={t('adminUI.appearanceDown', { name })}
                    onClick={() => update({ blocks: moveBlock(prefs.blocks, b.id, 1) })} icon={<ArrowDown size={15} aria-hidden="true" />} />
                  <Switch checked={b.on} label={t('adminUI.appearanceShow', { name })}
                    onChange={() => update({ blocks: prefs.blocks.map((x) => (x.id === b.id ? { ...x, on: !x.on } : x)) })} />
                </li>
              );
            })}
          </ul>
        </fieldset>
        <p className="adm-muted">{t('moderator.tuneSaved')}</p>
      </div>
    </Modal>
  );
}
