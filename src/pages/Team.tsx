import type { CSSProperties } from 'react';
import { Media } from '../components/Media';
import { team } from '../content/team';
import { useI18n } from '../i18n/I18nProvider';
import { useReveals } from '../motion/useReveals';
import ui from '../styles/ui.module.css';
import s from './Pages.module.css';
import { Services } from './home/Services';
import { TalkBand } from './home/TalkBand';
import { AperturePortrait } from './team/AperturePortrait';

export default function Team() {
  const { t, lang } = useI18n();
  const ref = useReveals<HTMLDivElement>();

  return (
    <div ref={ref}>
      <section className={s.introTeam} data-section={t.team.title}>
        <h1 className={ui.pageTitle}>{t.team.title}</h1>
        <p className={s.lede}>{t.team.intro}</p>
      </section>
      <ul className={s.teamGrid} data-section={team[lang].map((m) => m.name.split(' ')[0]).join(' · ')}>
        {team[lang].map((m) => (
          <li key={m.id} className={s.member} data-reveal>
            {m.photo && !m.portrait.src ? (
              <AperturePortrait member={{ ...m, photo: m.photo }} />
            ) : (
              // Editors can swap a portrait without creating two custom aperture layers.
              <div className={s.portrait} data-tone={m.backdropTone} style={{ '--backdrop': m.backdrop } as CSSProperties}>
                <Media {...m.portrait} ratio="3/4" sizes="(min-width: 1500px) 25vw, (min-width: 760px) 50vw, 100vw" />
              </div>
            )}
            <div className={s.memberText}>
              <h2 className={s.memberName}>{m.name}</h2>
              <span className={s.role}>{m.role}</span>
              <p className={s.bio}>{m.bio}</p>
            </div>
          </li>
        ))}
      </ul>
      <Services />
      <TalkBand />
    </div>
  );
}
