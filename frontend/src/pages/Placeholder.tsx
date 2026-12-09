import PageHeader from '../components/PageHeader.tsx'

export default function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        {text}
      </div>
    </>
  )
}
