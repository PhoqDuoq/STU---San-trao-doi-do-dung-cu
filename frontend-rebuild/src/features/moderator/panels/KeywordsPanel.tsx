import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { errorText } from '@/shared/api';
import {
  Badge, Btn, Card, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Pagination, SearchInput, Segmented, Switch, TableSkeleton, Toolbar,
  BlockError, usePagination, useToast, useUrlParam,
} from '@/features/admin/adminUi';
import { fold } from '@/features/admin/panels/status';
import { checkText, createKeyword, deleteKeyword, updateKeyword } from '../moderatorApi';
import { highlight } from '../modUtils';
import type { CheckTextResult, Keyword, KeywordSeverity } from '../types';
import type { ModCtx } from './ctx';

const SEVERITIES: KeywordSeverity[] = ['AUTO_REJECT', 'FLAG_FOR_REVIEW'];
const CATEGORIES = ['PROHIBITED_ITEM', 'SCAM', 'CONTACT', 'OFFENSIVE'];

export function KeywordsPanel({ ctx }: { ctx: ModCtx }) {
  const { t } = useTranslation();
  const toast = useToast();
  const list = ctx.keywords;
  const [filter, setFilter] = useUrlParam('filter', 'ALL');
  const [query, setQuery] = useState('');
  const hit = (list || []).filter((k) => fold(`${k.keyword} ${k.category}`).includes(fold(query.trim())));
  const rows = hit.filter((k) => filter === 'ALL' || k.severity === filter);
  const { page, setPage, pageItems, totalPages } = usePagination(rows, 10, `${filter}|${query}`);
  const [editing, setEditing] = useState<Keyword | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Keyword | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const catLabel = (c?: string | null) => t(`moderator.kwCats.${c || 'PROHIBITED_ITEM'}`, { defaultValue: c || '' });

  const toggle = async (k: Keyword) => {
    setBusyId(k.id);
    try {
      const saved = await updateKeyword(k.id, { isActive: !k.isActive });
      ctx.setKeywords((all) => all.map((x) => (x.id === k.id ? saved : x)));
      toast('success', saved.isActive ? t('moderator.kwOn', { word: k.keyword }) : t('moderator.kwOff', { word: k.keyword }));
      ctx.afterChange(['moderationLogs']);
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusyId(null);
    }
  };
  const remove = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      await deleteKeyword(deleting.id);
      ctx.setKeywords((all) => all.filter((x) => x.id !== deleting.id));
      toast('success', t('moderator.kwDeleted', { word: deleting.keyword }));
      setDeleting(null);
      ctx.afterChange(['moderationLogs']);
    } catch (err) {
      toast('error', errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader
        description={t('moderator.keywordsDesc')}
        actions={<Btn variant="primary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>{t('moderator.kwAdd')}</Btn>}
      />
      <ScanBox words={(list || []).filter((k) => k.isActive).map((k) => k.keyword)} />
      <Card flush>
        <Segmented label={t('moderator.kwWhen')} value={filter} onChange={setFilter} options={[
          { value: 'ALL', label: t('adminUI.all'), count: hit.length },
          ...SEVERITIES.map((s) => ({ value: s, label: t(`moderator.severity.${s}`), count: hit.filter((k) => k.severity === s).length })),
        ]} />
        <Toolbar><SearchInput value={query} onChange={setQuery} placeholder={t('moderator.kwFind')} /></Toolbar>
        {ctx.keywordsError ? <div className="adm-pad"><BlockError message={ctx.keywordsError} onRetry={ctx.reloadKeywords} /></div>
          : !list ? <TableSkeleton cols={5} />
          : !rows.length ? <EmptyState title={t('moderator.emptyTitle')} description={list.length ? t('moderator.noMatch') : t('moderator.kwNone')} />
          : (
            <>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>{t('moderator.kwWord')}</th>
                      <th>{t('moderator.kwGroup')}</th>
                      <th>{t('moderator.kwWhen')}</th>
                      <th>{t('moderator.kwActive')}</th>
                      <th><span className="sr-only">{t('adminUI.actions')}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageItems.map((k) => (
                      <tr key={k.id}>
                        <td data-label={t('moderator.kwWord')}><strong>{k.keyword}</strong></td>
                        <td data-label={t('moderator.kwGroup')}>{catLabel(k.category)}</td>
                        <td data-label={t('moderator.kwWhen')}><Badge tone={k.severity === 'AUTO_REJECT' ? 'danger' : 'warning'}>{t(`moderator.severity.${k.severity}`)}</Badge></td>
                        <td data-label={t('moderator.kwActive')}>
                          <Switch checked={k.isActive} disabled={busyId === k.id} onChange={() => void toggle(k)} label={t('moderator.kwToggle', { word: k.keyword })} />
                        </td>
                        <td>
                          <div className="adm-row">
                            <Btn size="sm" onClick={() => setEditing(k)} aria-label={`${t('adminUI.edit')} ${k.keyword}`}>{t('adminUI.editShort')}</Btn>
                            <Btn size="sm" className="adm-btn-outline-danger" onClick={() => setDeleting(k)} aria-label={`${t('adminUI.delete')} ${k.keyword}`}>{t('adminUI.delete')}</Btn>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} totalPages={totalPages} total={rows.length} pageSize={10} onChange={setPage} />
            </>
          )}
      </Card>

      <KeywordModal target={editing} existing={list || []} onClose={() => setEditing(null)} onSaved={(k, created) => {
        ctx.setKeywords((all) => (created ? [k, ...all] : all.map((x) => (x.id === k.id ? k : x))));
        toast('success', t('moderator.kwSaved'));
        setEditing(null);
        ctx.afterChange(['moderationLogs']);
      }} catLabel={catLabel} />
      <ConfirmDialog
        open={!!deleting}
        busy={busyId === deleting?.id}
        title={t('moderator.kwDeleteTitle', { word: deleting?.keyword })}
        message={t('moderator.kwDeleteMessage')}
        confirmLabel={t('adminUI.delete')}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
      />
    </>
  );
}

/** Kiểm tra thử bằng chính bộ dò của server, để kết quả giống lúc người bán đăng tin. */
function ScanBox({ words }: { words: string[] }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [result, setResult] = useState<CheckTextResult | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!text.trim()) { setResult(null); setError(''); return undefined; }
    let live = true;
    const id = window.setTimeout(() => {
      checkText(text).then((r) => { if (live) { setResult(r); setError(''); } }, (err) => { if (live) setError(errorText(err)); });
    }, 400);
    return () => { live = false; window.clearTimeout(id); };
  }, [text]);
  const flagged = useMemo(() => result?.flaggedKeywords?.length ? result.flaggedKeywords : [], [result]);
  return (
    <section className="adm-card adm-scan">
      <Field label={t('moderator.scanLabel')} full>
        <textarea rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('moderator.scanPlaceholder')} />
      </Field>
      <div role="status" className="adm-scan-out">
        {error ? <span className="adm-inline-error">{error}</span> : result && (result.clean || !flagged.length
          ? <Badge tone="success">{t('moderator.scanClean')}</Badge>
          : (
            <>
              <Badge tone={result.suggestedAction === 'AUTO_REJECT' ? 'danger' : 'warning'}>
                {t(`moderator.severity.${result.suggestedAction === 'AUTO_REJECT' ? 'AUTO_REJECT' : 'FLAG_FOR_REVIEW'}`)}
              </Badge>
              <p className="adm-text">{highlight(text, flagged.length ? flagged : words)}</p>
            </>
          ))}
      </div>
    </section>
  );
}

function KeywordModal({ target, existing, onClose, onSaved, catLabel }: {
  target: Keyword | 'new' | null;
  existing: Keyword[];
  onClose: () => void;
  onSaved: (k: Keyword, created: boolean) => void;
  catLabel: (c?: string | null) => string;
}) {
  const { t } = useTranslation();
  const editing = target && target !== 'new' ? target : null;
  const [word, setWord] = useState('');
  const [category, setCategory] = useState('PROHIBITED_ITEM');
  const [severity, setSeverity] = useState<KeywordSeverity>('FLAG_FOR_REVIEW');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!target) return;
    setWord(editing?.keyword || '');
    setCategory(editing?.category || 'PROHIBITED_ITEM');
    setSeverity(editing?.severity || 'FLAG_FOR_REVIEW');
    setError('');
  }, [target, editing]);
  const cats = [...new Set([...CATEGORIES, ...(editing?.category ? [editing.category] : [])])];

  const save = async () => {
    const w = word.trim();
    if (!w) { setError(t('moderator.kwRequired')); return; }
    if (existing.some((x) => x.id !== editing?.id && x.keyword.toLowerCase() === w.toLowerCase())) { setError(t('moderator.kwDuplicate')); return; }
    setBusy(true);
    try {
      const body = { keyword: w, category, severity };
      onSaved(editing ? await updateKeyword(editing.id, body) : await createKeyword({ ...body, isActive: true }), !editing);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!target}
      onClose={onClose}
      title={editing ? t('moderator.kwEdit') : t('moderator.kwAdd')}
      size="sm"
      footer={(
        <>
          <Btn variant="ghost" onClick={onClose} disabled={busy}>{t('adminUI.cancel')}</Btn>
          <Btn variant="primary" onClick={() => void save()} disabled={busy}>{busy ? t('adminUI.processing') : t('adminUI.save')}</Btn>
        </>
      )}
    >
      <div className="adm-form-grid">
        <Field label={t('moderator.kwWord')} error={error} full>
          <input value={word} maxLength={100} autoComplete="off" onChange={(e) => { setWord(e.target.value); setError(''); }} />
        </Field>
        <Field label={t('moderator.kwGroup')}>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>{cats.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}</select>
        </Field>
        <Field label={t('moderator.kwWhen')}>
          <select value={severity} onChange={(e) => setSeverity(e.target.value as KeywordSeverity)}>
            {SEVERITIES.map((s) => <option key={s} value={s}>{t(`moderator.severity.${s}`)}</option>)}
          </select>
        </Field>
      </div>
    </Modal>
  );
}
