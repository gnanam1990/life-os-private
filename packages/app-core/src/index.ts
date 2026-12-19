export const packageName = '@lifeos/app-core' as const;

export { createLifeOs, type LifeOs, type CoreRequest, type CoreOptions, type StreamError, type StreamHandle } from './core.js';
export { runScreenPipeline } from './screen/pipeline.js';
export { encodeSseFrame, createSseParser, frameCursor, subscribeHttp, type HttpSubscribeOptions, type StreamErrorCode } from './sse/index.js';
