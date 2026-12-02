import { promises as fs } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { join } from 'node:path'
import type { Plugin } from 'vite'

const ENDPOINT = '/__resume-files'
const MAX_BODY = 2 * 1024 * 1024
// 只排除 Windows 文件名非法字符；中文、空格照常可用
const VALID_ID = /^[^\\/:*?"<>|]{1,80}$/

function isSafeId(id: string) {
  if (!VALID_ID.test(id) || id.startsWith('.')) return false
  for (const ch of id) {
    const code = ch.codePointAt(0) ?? 0
    if (code < 32 || code === 127) return false
  }
  return true
}

export interface ResumeFileRecord {
  id: string
  mtime: number
  data: unknown
}

function send(res: ServerResponse, status: number, body?: unknown) {
  res.statusCode = status
  if (body === undefined) {
    res.end()
    return
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > MAX_BODY) {
        req.destroy()
        reject(new Error('简历数据超过 2MB'))
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function parseId(raw: string) {
  let id = ''
  try {
    id = decodeURIComponent(raw)
  } catch {
    return ''
  }
  return isSafeId(id) ? id : ''
}

async function readRecords(dir: string): Promise<ResumeFileRecord[]> {
  await fs.mkdir(dir, { recursive: true })
  const names = (await fs.readdir(dir)).filter((n) => n.endsWith('.json') && !n.startsWith('.'))
  const records: ResumeFileRecord[] = []
  for (const name of names) {
    const file = join(dir, name)
    try {
      const [text, stat] = await Promise.all([fs.readFile(file, 'utf8'), fs.stat(file)])
      const data = JSON.parse(text)
      if (data && typeof data === 'object' && !Array.isArray(data))
        records.push({ id: name.slice(0, -5), mtime: stat.mtimeMs, data })
    } catch {
      // 损坏的 JSON 或写入中的临时文件直接跳过
    }
  }
  return records
}

export function resumeFiles(): Plugin {
  return {
    name: 'yresume:resume-files',
    apply: 'serve',
    configureServer(server) {
      const dir = join(server.config.root, 'resumes')
      server.middlewares.use((req, res, next) => {
        const path = (req.url || '').split('?')[0]
        if (path !== ENDPOINT && !path.startsWith(`${ENDPOINT}/`)) {
          next()
          return
        }
        void (async () => {
          try {
            const method = (req.method || 'GET').toUpperCase()
            const rawId = path.slice(ENDPOINT.length).replace(/^\/+/, '')
            if (!rawId) {
              if (method !== 'GET') {
                send(res, 405)
                return
              }
              send(res, 200, { files: await readRecords(dir) })
              return
            }
            const id = parseId(rawId)
            if (!id) {
              send(res, 400, { error: '简历 id 不合法' })
              return
            }
            const file = join(dir, `${id}.json`)
            if (method === 'GET') {
              try {
                send(res, 200, JSON.parse(await fs.readFile(file, 'utf8')))
              } catch {
                send(res, 404, { error: 'not found' })
              }
              return
            }
            if (method === 'DELETE') {
              await fs.rm(file, { force: true })
              send(res, 204)
              return
            }
            if (method !== 'PUT') {
              send(res, 405)
              return
            }
            let body: unknown
            try {
              body = JSON.parse(await readBody(req))
            } catch {
              send(res, 400, { error: '简历数据不是有效的 JSON' })
              return
            }
            if (!body || typeof body !== 'object' || Array.isArray(body)) {
              send(res, 400, { error: '简历数据必须是 JSON 对象' })
              return
            }
            await fs.mkdir(dir, { recursive: true })
            const tmp = `${file}.${process.pid}.tmp`
            await fs.writeFile(tmp, `${JSON.stringify(body, null, 2)}\n`, 'utf8')
            await fs.rename(tmp, file)
            send(res, 204)
          } catch (e) {
            send(res, 500, { error: e instanceof Error ? e.message : '简历文件读写失败' })
          }
        })()
      })
    },
  }
}
