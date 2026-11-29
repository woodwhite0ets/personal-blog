/**
 * 中文简介生成（本地 llama.cpp 的 Qwen3-4B）
 *
 * 采集脚本与回填脚本共用这一份，避免 prompt / 清洗规则各写一遍。
 * 环境变量：
 *   LLM_ENDPOINT  默认 http://127.0.0.1:8092/v1/chat/completions
 *   LLM_MODEL     默认 qwen3-4b（llama@llm 上实际加载的模型）
 */

export const LLM_ENDPOINT =
  process.env.LLM_ENDPOINT || 'http://127.0.0.1:8092/v1/chat/completions';
export const LLM_MODEL = process.env.LLM_MODEL || 'qwen3-4b';

// 术语与格式在 prompt 里锁定
const SYSTEM_PROMPT = `你是技术编辑，为「每日 AI 项目榜」写中文介绍。

规则：
- 一句话，不超过 30 个汉字
- 说清「它是什么 + 能做什么」，客观陈述，不评价、不渲染
- 术语统一：agent=智能体，harness=框架，skill=技能，inference=推理，serving=部署
- 不写项目名开头，不用引号，不用"它是一个……"的句式
- 只输出这句话

示例：
英文：A fast inference engine for large language models with OpenAI-compatible API.
中文：为大模型提供兼容 OpenAI 接口的高速推理引擎。
英文：Browser automation framework that lets vision models click through web apps.
中文：浏览器自动化框架，让视觉模型像人一样操作网页应用。`;

const TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS || 45000);
const RETRIES = Number(process.env.LLM_RETRIES || 1);

// 2026-11-29 加：fetch 原来没有超时，本地模型偶发卡住会一直等到系统级超时（表现为「模型挂了」）。
// 现在单次 45s 超时 + 失败重试 1 次（退避 2s）；两次都失败才抛给上层（上层会保留历史中文，不洗库）。
async function callLLM(body, attempt = 0) {
  try {
    const res = await fetch(LLM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`LLM ${res.status}`);
    return await res.json();
  } catch (err) {
    if (attempt < RETRIES) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      return callLLM(body, attempt + 1);
    }
    throw err.name === 'TimeoutError' ? new Error(`LLM 超时 ${TIMEOUT_MS}ms`) : err;
  }
}

export async function zhSummary(repo, desc) {
  // 空描述不调模型：模型会自己编一个（实测「foo/dead」被编成
  // 「一个用于构建和管理智能体的框架」）。没输入就该没输出。
  if (!desc || !desc.trim()) return '';
  const body = {
    model: LLM_MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `项目：${repo}\n英文：${desc}` },
    ],
    temperature: 0.2,
    max_tokens: 200,
    stream: false,
    // 8092 上跑的是 Qwen3 思考模型：不关思考时答案落在 reasoning_content，
    // content 为空且 finish_reason=length，脚本会拿到空串却不报错（2026-10-31 起中文全空）。
    chat_template_kwargs: { enable_thinking: false },
  };
  const json = await callLLM(body);
  let text = (json.choices?.[0]?.message?.content || '').trim().replace(/\s+/g, ' ');
  text = text.replace(/^["“”'「」]|["“”'「」]$/g, '');
  return text.slice(0, 80);
}

// 模型输出不稳定（超长、多句、括号枚举），用确定性规则收敛成一句话
// 中文之间去空格，中英文之间保留单空格，避免 "ClaudeCode" 这种粘连
export function tightenZh(raw, max = 36) {
  let t = (raw || '').replace(/[\u201c\u201d\u2018\u2019"']/g, '').trim();
  if (!t) return '';
  const len = (str) => [...str].length;
  t = t.replace(/\s+/g, ' ')
       .replace(/(?<=[\u4e00-\u9fa5\uff0c\u3002\uff1b\uff1a])\s+(?=[\u4e00-\u9fa5\uff0c\u3002\uff1b\uff1a])/g, '');
  // 去掉括号补充/枚举（括号未闭合也一并清掉）
  const stripped = t
    .replace(/\uff08[^\uff08\uff09]*\uff09?/g, '')
    .replace(/\([^()]*\)?/g, '')
    .replace(/[\uff0c\u3001\uff1b\uff1a,;:]{2,}/g, '\uff0c')
    .replace(/^[\uff0c\u3002\uff1b\uff1a\s]+|[\uff0c\u3001\uff1b\uff1a\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (len(stripped) >= 8) t = stripped;
  // 只保留第一句
  const m = t.match(/^(.+?[\u3002\uff01\uff1f])/);
  if (m) t = m[1].replace(/[\u3002\uff01\uff1f]$/, '');
  if (len(t) <= max) return t;
  // 按逗号累加，避免硬切断句；被 max 截断时丢掉最后一个半句（
  // 否则会出现「……的框架，支持桌面」这种悬空收尾）
  const parts = t.split(/(?<=[\uff0c\u3001\uff1b])/);
  let out = '';
  let used = 0;
  for (const p of parts) {
    if (len(out + p) > max) break;
    out += p;
    used += 1;
  }
  if (used > 1 && used < parts.length) {
    const trimmed = parts.slice(0, used - 1).join('').replace(/[\uff0c\u3001\uff1b\uff1a]$/, '').trim();
    if (len(trimmed) >= 12) out = trimmed;
  }
  out = out.replace(/[\uff0c\u3001\uff1b\uff1a]$/, '').trim();
  if (len(out) < 10) out = [...t].slice(0, max).join('');
  return out;
}
