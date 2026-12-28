import styles from '../../cash-advance.module.css';

/** Open a configured Google Sheets master in the same copy screen used by Bulk PV. */
export function cashAdvanceTemplateCopyUrl(value: string) {
  try {
    const url = new URL(value.trim());
    const match = /^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/.exec(url.pathname);
    if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com' || !match || url.username || url.password) return '';
    return `https://docs.google.com/spreadsheets/d/${match[1]}/copy`;
  } catch {
    return '';
  }
}

export function TemplateSheetButton({ label, url }: { label: string; url: string }) {
  const copyUrl = cashAdvanceTemplateCopyUrl(url);
  return copyUrl
    ? <a className={styles.templateSheetButton} href={copyUrl} rel="noreferrer" target="_blank">{label} ↗</a>
    : <button className={styles.templateSheetButton} disabled title="Add a valid Google Sheets template URL to the environment configuration." type="button">{label} ↗</button>;
}
