import { Link } from 'react-router-dom'
import { UploadDropzone } from '../components/UploadDropzone'
export function Upload() {
  return (
    <>
      <header className="page-heading">
        <h1>Upload music</h1>
        <Link to="/songs" className="secondary">
          All Songs
        </Link>
      </header>
      <p className="text-muted mb-6">
        Audio and album art stay in this browser. Identical files are skipped automatically.
      </p>
      <UploadDropzone />
    </>
  )
}
