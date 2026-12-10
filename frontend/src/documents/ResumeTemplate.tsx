// A4 resume: blue sidebar (photo, contact, education, skills, languages) and a
// timeline of experience on the right. Styles in documents.css.
import type { ReactNode } from 'react'
import { Inline } from './Markdown.tsx'
import type { Resume } from './types.ts'

const ICONS: Record<string, ReactNode> = {
  phone: <path d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z" />,
  email: <path d="M3 5h18c.6 0 1 .4 1 1v12c0 .6-.4 1-1 1H3a1 1 0 0 1-1-1V6c0-.6.4-1 1-1zm1 2.4V17h16V7.4l-8 5.3zM5.2 7 12 11.5 18.8 7z" />,
  location: <path d="M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />,
  linkedin: <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-3a15 15 0 0 0-1.3-3.9A8 8 0 0 1 18.9 8zM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4zM4.3 14a8 8 0 0 1 0-4h3.4a16 16 0 0 0 0 4zm.8 2h3a15 15 0 0 0 1.3 3.9A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.3-3.9C8.8 5.3 8.4 6.6 8.1 8zM12 20c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4zm2.3-6H9.7a14 14 0 0 1 0-4h4.6a14 14 0 0 1 0 4zm.3 5.9c.6-1.2 1-2.5 1.3-3.9h3a8 8 0 0 1-4.3 3.9zm1.7-5.9a16 16 0 0 0 0-4h3.4a8 8 0 0 1 0 4z" />,
}
ICONS.website = ICONS.linkedin

export function FullName({ name }: { name: string }) {
  const [first, ...rest] = name.split(' ')
  return (
    <h1 className="doc-name">
      <b>{first}</b> {rest.join(' ')}
    </h1>
  )
}

export default function ResumeTemplate({ resume: r }: { resume: Resume }) {
  const contact = Object.entries(r.contact ?? {}).filter(([, v]) => v)
  return (
    <div className="doc-page resume">
      <aside className="rs-side">
        <img
          className="rs-photo"
          src={r.photo ?? '/api/profile/photo'}
          alt=""
          onError={(e) => (e.currentTarget.style.display = 'none')}
        />
        {contact.length > 0 && (
          <div className="rs-contact">
            {contact.map(([key, value]) => (
              <div key={key}>
                <span className="rs-icon">
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    {ICONS[key]}
                  </svg>
                </span>
                {value}
              </div>
            ))}
          </div>
        )}
        {r.education.length > 0 && (
          <section>
            <h2>Education</h2>
            {r.education.map((e, i) => (
              <div key={i} className="rs-edu">
                <b>
                  {e.start} - {e.end} {e.degree}
                </b>
                <div className="rs-group">{e.school}</div>
                {e.details?.map((d, j) => <div key={j}>{d}</div>)}
              </div>
            ))}
          </section>
        )}
        {r.skills.length > 0 && (
          <section>
            <h2>Skills</h2>
            <ul>
              {r.skills.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </section>
        )}
        {r.technical_skills.length > 0 && (
          <section>
            <h2>Technical skills</h2>
            {r.technical_skills.map((g, i) => (
              <div key={i}>
                <div className="rs-group">{g.name}:</div>
                {g.items.join(', ')}
              </div>
            ))}
          </section>
        )}
        {r.languages.length > 0 && (
          <section>
            <h2>Languages</h2>
            <ul>
              {r.languages.map((l, i) => (
                <li key={i}>
                  {l.name} {l.level && <em>({l.level})</em>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>

      <main className="rs-main">
        <FullName name={r.name} />
        {r.headline && <div className="doc-headline">{r.headline}</div>}
        {r.summary.length > 0 && (
          <div className="rs-summary">
            {r.summary.map((p, i) => (
              <p key={i}>
                <Inline text={p} />
              </p>
            ))}
          </div>
        )}
        {r.experience.length > 0 && (
          <>
            <h2>Professional experience</h2>
            <div className="rs-timeline">
              {r.experience.map((e, i) => (
                <div key={i} className="rs-entry">
                  <div className="rs-entry-head">
                    <span>
                      <b>{e.role} - </b> <em>{e.company}</em>
                    </span>
                    <span className="rs-dates">
                      {e.start} - {e.end ?? 'current'}
                    </span>
                  </div>
                  {(e.description || e.location) && (
                    <div>{[e.description, e.location].filter(Boolean).join(' · ')}</div>
                  )}
                  {e.bullets.length > 0 && (
                    <ul>
                      {e.bullets.map((b, j) => (
                        <li key={j}>
                          <Inline text={b} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        {!!r.projects?.length && (
          <>
            <h2>Projects & publications</h2>
            <div className="rs-timeline">
              {r.projects.map((p, i) => (
                <div key={i} className="rs-entry">
                  <div className="rs-entry-head">
                    <b>{p.url ? <a href={p.url}>{p.title}</a> : p.title}</b>
                    {p.date && <span className="rs-dates">{p.date}</span>}
                  </div>
                  {p.description && <Inline text={p.description} />}
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
