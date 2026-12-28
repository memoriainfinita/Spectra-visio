import { unzip, zip, type AsyncZippable } from 'fflate'
import { NotAShow, type ShowFiles } from './show'

// A show packed in one file. All of it is in memory meanwhile, so there is a limit.

export const MAX_SHOW_BYTES = 1024 ** 3
const MAX_FILES = 2000

// Videos and images are compressed already: stored as they are.
export function packShow(files: ShowFiles): Promise<Blob> {
  const input: AsyncZippable = {}
  for (const [path, data] of Object.entries(files)) input[path] = [data, { level: path.startsWith('media/') ? 0 : 6 }]
  return new Promise((resolve, reject) => zip(input, (err, data) => (err ? reject(err) : resolve(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'application/zip' })))))
}

// Refuses more than the limit, going by the sizes the zip declares.
export function unpackShow(data: Uint8Array, max = MAX_SHOW_BYTES): Promise<ShowFiles> {
  let total = 0
  let count = 0
  let over = false
  return new Promise((resolve, reject) => {
    unzip(
      data,
      {
        filter: (f) => {
          if (f.name.endsWith('/')) return false
          total += f.originalSize
          count++
          if (total > max || count > MAX_FILES) over = true
          return !over
        },
      },
      (err, files) => {
        if (over) reject(new RangeError('too big'))
        else if (err) reject(new NotAShow(err.message))
        else resolve(files)
      },
    )
  })
}
