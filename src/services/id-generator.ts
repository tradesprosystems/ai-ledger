// src/services/id-generator.ts

/**
 * ID生成器服务
 */
export function makeId(): string {
  // 使用 crypto.randomUUID 如果可用，否则回退到简单随机
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rnd = (globalThis as any).crypto?.randomUUID?.();
  return typeof rnd === 'string' ? rnd : Math.random().toString(36).slice(2);
}

/**
 * 生成时间戳ID
 */
export function makeTimestampId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}