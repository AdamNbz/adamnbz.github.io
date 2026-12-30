import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { readPdf } from '../lib/pdf-text.js'
import { parseCv } from '../lib/cv-parser.js'

// PDF được đọc ngay trong trình duyệt, không gửi đi đâu.
export async function extractCv(file) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  return parseCv(await readPdf(pdfjs, new Uint8Array(await file.arrayBuffer())))
}
