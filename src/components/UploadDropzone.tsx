import { useState } from 'react'
import { CloudUpload, FileMusic } from 'lucide-react'
import { notify, refresh, report } from '../hooks/useIndexedDb'
import { importMp3 } from '../lib/id3'
import { explain } from '../lib/audio'
type Result = { name: string; message: string; failed?: boolean }
export function UploadDropzone() {
  const [drag, setDrag] = useState(false)
  const [batch, setBatch] = useState({ total: 0, current: '' })
  const [results, setResults] = useState<Result[]>([])
  const busy = !!batch.current
  async function upload(files: File[]) {
    if (busy || !files.length) return
    setResults([])
    let added = 0
    for (const file of files) {
      setBatch({ total: files.length, current: file.name })
      let result: Result
      try {
        const saved = await importMp3(file)
        if (saved) added++
        result = { name: file.name, message: saved ? 'Imported' : 'Duplicate skipped' }
      } catch (error) {
        result = { name: file.name, message: explain(error), failed: true }
      }
      setResults((prev) => [result, ...prev])
    }
    setBatch({ total: files.length, current: '' })
    await refresh().catch(report)
    notify('Import finished · ' + added + ' of ' + files.length + ' added')
  }
  return (
    <>
      <label
        className={'dropzone' + (drag ? ' hovering' : '')}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          void upload(Array.from(e.dataTransfer.files))
        }}
      >
        <CloudUpload />
        <h2>Drop MP3s here</h2>
        <p>Import one song or an entire collection.</p>
        <span className="primary">Choose files</span>
        <input
          className="sr-only"
          type="file"
          multiple
          accept=".mp3,audio/mpeg"
          disabled={busy}
          onChange={(e) => {
            void upload(Array.from(e.target.files ?? []))
            e.target.value = ''
          }}
        />
      </label>
      {batch.total > 0 && (
        <section className="progress">
          <div aria-live="polite">
            {busy ? 'Reading ' + batch.current : 'Import finished'} · {results.length} of{' '}
            {batch.total}
          </div>
          <progress value={results.length} max={batch.total} />
          {results.map((result, i) => (
            <div className="choice" key={i}>
              <FileMusic />
              <span className="truncate flex-1">{result.name}</span>
              <small className={result.failed ? 'error' : ''}>{result.message}</small>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
