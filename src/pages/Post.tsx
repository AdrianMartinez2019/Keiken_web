import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Media } from '../components/Media';
import { formatPostDate, getPost, type Block } from '../content/posts';
import { useI18n } from '../i18n/I18nProvider';
import { localizedPath } from '../i18n/paths';
import { canonicalUrl } from '../seo/meta';
import ui from '../styles/ui.module.css';
import s from './Pages.module.css';
import NotFound from './NotFound';

function RichText({ blocks }: { blocks: Block[] }) {
  return (
    <div className={s.rich}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'p':
            return <p key={i}>{b.text}</p>;
          case 'h2':
            return <h2 key={i}>{b.text}</h2>;
          case 'quote':
            return (
              <blockquote key={i}>
                {b.text}
                {b.cite && <cite>{b.cite}</cite>}
              </blockquote>
            );
          case 'image':
            return (
              <figure key={i}>
                <Media {...b.media} ratio="16/9" sizes="(min-width: 800px) 760px, 100vw" />
                {b.caption && <figcaption>{b.caption}</figcaption>}
              </figure>
            );
        }
      })}
    </div>
  );
}

export default function Post() {
  const { t, lang } = useI18n();
  const { slug } = useParams();
  const post = getPost(slug);
  const [copied, setCopied] = useState(false);
  if (!post) return <NotFound />;

  // Canonical URL: same on server and client (hydration-safe) and what we want shared.
  const url = canonicalUrl(localizedPath(`/blog/${post.slug}`, lang));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      /* clipboard blocked — nothing to do */
    }
  };

  return (
    <article className={s.article} data-section={post.title}>
      <span className={ui.eyebrow}>
        {post.category} · <time dateTime={post.date}>{formatPostDate(post.date, lang)}</time>
      </span>
      <h1 className={s.postH1}>{post.title}</h1>
      <Media {...post.cover} label={t.post.coverPlaceholder} ratio="16/9" priority sizes="(min-width: 800px) 760px, 100vw" />
      <p className={s.postLead}>{post.excerpt}</p>
      <RichText blocks={post.body} />
      <div className={s.share}>
        <span>{t.post.share}</span>
        <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
          {t.post.linkedin}
        </a>
        <button type="button" onClick={copy}>
          {copied ? t.post.copied : t.post.copy}
        </button>
        <span className="visually-hidden" aria-live="polite">
          {copied ? t.post.copied : ''}
        </span>
      </div>
    </article>
  );
}
