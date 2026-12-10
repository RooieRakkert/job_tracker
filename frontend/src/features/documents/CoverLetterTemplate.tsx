// A4 cover letter in the same style as the resume: name header, contact line, Markdown body.
import type { Job } from '../../shared/api.ts'
import { Markdown } from './DocText.tsx'
import { FullName } from './ResumeTemplate.tsx'
import type { Resume } from './types.ts'

export default function CoverLetterTemplate({ sender, job, content, date }: { sender: Resume; job?: Job; content: string; date: string }) {
  const contact = Object.values(sender.contact ?? {}).filter(Boolean)
  return (
    <div className="doc-page letter">
      <div className="lt-bar" />
      <div className="lt-body">
        <FullName name={sender.name} />
        {sender.headline && <div className="doc-headline">{sender.headline}</div>}
        <div className="lt-contact">
          {contact.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
        <div className="lt-meta">
          <div>
            {job && (
              <>
                <b>{job.company}</b>
                <div>{job.location}</div>
                <div>Re: {job.title}</div>
              </>
            )}
          </div>
          <span className="rs-dates">{new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        </div>
        <div className="lt-text">
          <Markdown text={content} />
        </div>
      </div>
    </div>
  )
}
