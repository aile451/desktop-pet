# Desktop Pet — Electron 31 + Vite + React 18 + TS · Windows 透明无边框浮动窗

```
src/main/        主进程: 窗口 · 托盘 · IPC · AI provider
src/preload/     contextBridge API
src/renderer/pet/     宠物窗口
src/renderer/chat/    聊天面板
src/renderer/settings/设置窗口
scripts/transparentize.py  白底→透明 PNG（用户素材预处理）
```

**存储**: electron-store（AES-256 加密 API Key）+ Dexie.js IndexedDB  
**打包**: `npx electron-builder --win portable`，镜像 `npmmirror.com`

## 不易发现的入口

| 场景 | 位置 |
|------|------|
| AI 端点裸 host 自动补全（否则 404） | `src/main/ai/types.ts` → `normalizeEndpoint()` |
| 托盘子菜单强制切宠物状态 | `src/main/tray.ts` → `'pet-state-override'` 事件 |
| 宠物按时段自动换状态/图/动画 | `src/renderer/pet/hooks/usePetState.ts` |
| 用户提供的角色图白底透明化 | `python scripts/transparentize.py <in> <out>` |

## 踩坑

1. **切状态后帧闪烁** — 工作态递归 setTimeout 未清干净，孤儿链继续写帧
2. **DeepSeek 请求 404** — 存储的 baseUrl 缺 `/chat/completions` 路径
3. **dev 启动即退** — 旧 portable exe 占单实例锁，需先杀进程

## 命令

```bash
npm run build                 # 构建
npm run dev                   # 开发（先杀 Desktop Pet 进程）
npx electron-builder --win portable  # 打包
```
