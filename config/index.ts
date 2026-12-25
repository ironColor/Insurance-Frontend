import { defineConfig, type UserConfigExport } from '@tarojs/cli'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import type { Plugin } from 'vite'

import devConfig from './dev'
import prodConfig from './prod'

const agreementPdfBase64: Plugin = {
  name: 'agreement-pdf-base64',
  enforce: 'pre',
  load(id) {
    const [filePath, query] = id.split('?')
    if (query !== 'base64' || !filePath.toLowerCase().endsWith('.pdf')) return null
    return `export default ${JSON.stringify(readFileSync(filePath).toString('base64'))}`
  }
}

const pdfiumBinary = require.resolve('@embedpdf/pdfium/pdfium.wasm')
const pdfiumBrowser = join(dirname(pdfiumBinary), 'index.browser.js')
const pdfiumAsset = 'pages/plan/pdfium.wasm.br'
let compressedPdfium: Buffer | undefined
const pdfiumAssets: Plugin = {
  name: 'pdfium-weapp-assets',
  enforce: 'pre',
  resolveId(id) {
    if (id === '@embedpdf/pdfium') return pdfiumBrowser
  },
  transform(code, id) {
    if (id !== pdfiumBrowser) return
    // 小程序逻辑层没有标准 WebAssembly，只有 WXWebAssembly；Emscripten 的检测会打印
    // “no native wasm support detected”。在模块初始化前把标准对象指向 WXWebAssembly。
    // 保留 import.meta.url 会让 Rollup 在模块初始化时调用 require('url')，这里一并替换。
    const webAssemblyShim = "if (typeof globalThis !== 'undefined' && typeof globalThis.WebAssembly === 'undefined' && typeof WXWebAssembly !== 'undefined') { globalThis.WebAssembly = WXWebAssembly; }\n"
    return webAssemblyShim + code
      .replace("new URL('pdfium.wasm', import.meta.url).href", JSON.stringify(`/${pdfiumAsset}`))
      .replace(/\bimport\.meta\.url\b/g, "''")
  },
  generateBundle(_options, bundle) {
    if (Object.values(bundle).some(item => item.type === 'chunk' && /\brequire\(\s*['"](?:node:)?url['"]\s*\)/.test(item.code))) {
      this.error('小程序构建产物包含 Node.js 的 url 模块，无法在微信运行。')
    }
    compressedPdfium ??= brotliCompressSync(readFileSync(pdfiumBinary), {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 }
    })
    this.emitFile({ type: 'asset', fileName: pdfiumAsset, source: compressedPdfium })
    const licenses = ['LICENSE', 'LICENSE.pdfium'].map(name => readFileSync(join(dirname(pdfiumBinary), '..', name), 'utf8'))
    this.emitFile({ type: 'asset', fileName: 'pages/plan/pdfium.LICENSE.txt', source: licenses.join('\n\n') })
  }
}

const config: UserConfigExport<'vite'> = {
  projectName: 'insurance-mini-program',
  date: '2026-09-03',
  designWidth: 750,
  deviceRatio: {
    375: 2,
    640: 2.34,
    750: 1,
    828: 1.81
  },
  sourceRoot: 'src',
  outputRoot: 'dist',
  env: {
    TARO_APP_TENCENT_MAP_KEY: JSON.stringify(process.env.TARO_APP_TENCENT_MAP_KEY?.trim() || '')
  },
  framework: 'react',
  compiler: {
    type: 'vite',
    vitePlugins: [agreementPdfBase64, pdfiumAssets],
    prebundle: {
      enable: false
    }
  },
  cache: {
    enable: false
  },
  plugins: [],
  copy: {
    patterns: [
      { from: 'src/pages/about/images', to: 'dist/pages/about/images' }
    ],
    options: {}
  },
  mini: {
    postcss: {
      pxtransform: {
        enable: true,
        config: {}
      },
      url: {
        enable: true,
        config: {
          limit: 1024
        }
      },
      cssModules: {
        enable: false,
        config: {
          namingPattern: 'module',
          generateScopedName: '[name]__[local]___[hash:base64:5]'
        }
      }
    }
  }
}

export default defineConfig<'vite'>(async (merge, { mode }) => {
  return merge({}, config, mode === 'development' ? devConfig : prodConfig)
})
