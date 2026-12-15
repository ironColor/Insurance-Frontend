declare const defineAppConfig: (config: Taro.Config) => Taro.Config
declare const definePageConfig: (config: Taro.Config) => Taro.Config

declare module '*.pdf?base64' {
  const base64: string
  export default base64
}

