## Hi, I'm **Nwflower**

Systems Software, AI Agent Tooling & Developer Experience

- **Systems & Virtualization**: Author of [Reims-Go](https://github.com/Nwflower/Reims-Go) — a portable, single-binary GPU-accelerated macOS VM workbench for Windows x64 (Go + Wails), maintaining upstream compatibility patches for QEMU/WHPX & Win32 coroutines.
- **AI Agent Tooling & Runtime**: Deep contributor in the DeepSeek Harness (DSH) ecosystem — unified session protocol migration across 25+ coding agents ([dsh-chat-import](https://github.com/Nwflower/dsh-chat-import)), desktop UX engineering ([dsh-claude-style](https://github.com/Nwflower/dsh-claude-style)), multi-agent workspace concurrency, contract-driven subagent dispatch, and per-plugin profiling.
- **Open Source Impact**: **1,500+ stars** across original repositories; session parser layer merged into the 3.5k★ `dsh-TUI` project; upstream performance and compatibility improvements across Go, TypeScript, C, and Rust.
- **Beyond Infra**: Long-time game modder & community tool author (Civilization VI, *Probably Stolen* C# mods, Yunzai-Bot plugins & game knowledge bases).

---

## Featured Projects · 精选项目

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://github.com/Nwflower/Reims-Go"><b>Reims-Go</b></a> · <code>Go</code> <code>Wails</code> <code>QEMU/WHPX</code><br/>
      <img src="https://img.shields.io/github/stars/Nwflower/Reims-Go?style=flat-square&amp;label=stars" alt="stars"/>
      <img src="https://img.shields.io/github/forks/Nwflower/Reims-Go?style=flat-square&amp;label=forks" alt="forks"/><br/>
      Windows x64 免编译 GPU 加速 macOS 虚拟机工作台（GUI/CLI 单文件同源）。自建 <code>alpha→stable</code> 便携运行时与合规源码分发流水线，含 QEMU/WHPX 底层崩溃补丁、三层大小核动态绑核、Guest Tools 2.0（剪贴板/WebDAV/IME）与 CoW 秒级派生。
    </td>
    <td width="50%" valign="top">
      <a href="https://github.com/Nwflower/dsh-claude-style"><b>dsh-claude-style</b></a> · <code>TypeScript</code> <code>Design System</code><br/>
      <img src="https://img.shields.io/github/stars/Nwflower/dsh-claude-style?style=flat-square&amp;label=stars" alt="stars"/>
      <img src="https://img.shields.io/github/forks/Nwflower/dsh-claude-style?style=flat-square&amp;label=forks" alt="forks"/><br/>
      为 DeepSeek Harness Web GUI 高保真复刻 Claude Code Desktop 的视觉与交互体验：双画布色彩体系、排印层级、权限分段控件与状态驱动交互细节。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://github.com/Nwflower/dsh-chat-import"><b>dsh-chat-import</b></a> · <code>Node.js</code> <code>Protocol Parsing</code><br/>
      <img src="https://img.shields.io/github/stars/Nwflower/dsh-chat-import?style=flat-square&amp;label=stars" alt="stars"/>
      <img src="https://img.shields.io/github/forks/Nwflower/dsh-chat-import?style=flat-square&amp;label=forks" alt="forks"/><br/>
      跨 25+ AI 编程 Agent 的异构会话协议解析与无损迁移工具，完整保留工具调用、推理链与执行结果，支持可续聊导入、反向导出与同步；解析层已被 3.5k★ 项目 <code>dsh-TUI</code> 合并。
    </td>
    <td width="50%" valign="top">
      <a href="https://github.com/Nwflower/dsh-file-claim"><b>dsh-file-claim</b></a> · <code>Node.js</code> <code>Concurrency</code> <code>Git</code><br/>
      <img src="https://img.shields.io/github/stars/Nwflower/dsh-file-claim?style=flat-square&amp;label=stars" alt="stars"/>
      <img src="https://img.shields.io/npm/v/dsh-file-claim?style=flat-square&amp;label=npm" alt="npm"/><br/>
      面向多 Agent 并发共用工作区的文件认领与写入保护机制：租约声明与释放、心跳过期故障接管、基于 Git 三路合并的异步待合并区，防止并发静默覆盖。
    </td>
  </tr>
</table>

### More Agent Runtime & Observability · 更多 Agent 基础设施

- [dsh-pilot](https://github.com/Nwflower/dsh-pilot) — 契约驱动的 Master/Subagent 派发与确定性代码裁决框架（验收命令退出码、git-diff 白名单守卫、回执交叉校验），替代不可靠的 LLM 互评
- [dsh-perf-lens](https://github.com/Nwflower/dsh-perf-lens) — 进程内按插件归因的资源开销与卡顿分析面板（Node.js 宿主 CPU/内存/磁盘采样 + 浏览器 Long Animation Frames API）
- [dsh-gui-bridge](https://github.com/Nwflower/dsh-gui-bridge) — 面向 CLI 与模型工具的 DSH 浏览器端调试桥接
- [dsh-weneed](https://github.com/Nwflower/dsh-weneed) · [dsh-bash-wsl](https://github.com/Nwflower/dsh-bash-wsl) — 思维链触发与 Windows/WSL Shell 集成插件

### Community Tools & Game Modding · 社区工具与游戏模组

- **Yunzai-Bot 生态与图鉴库**（累计 350+★）：[Atlas](https://github.com/Nwflower/Atlas)（[genshin-atlas](https://github.com/Nwflower/genshin-atlas) · [star-rail-atlas](https://github.com/Nwflower/star-rail-atlas) · [zzz-atlas](https://github.com/Nwflower/zzz-atlas)）· [flower-plugin](https://github.com/Nwflower/flower-plugin) · [auto-plugin](https://github.com/Nwflower/auto-plugin)
- **游戏 Mod 与工具**：*Probably Stolen* C# 模组系列（[item-details](https://github.com/Nwflower/item-details) · [smart-inventory-arrange](https://github.com/Nwflower/smart-inventory-arrange) · [inorganic-chemistry](https://github.com/Nwflower/inorganic-chemistry) · [Workshop Uploader](https://github.com/Nwflower/ProbablyStolenWorkshopUploader) WinUI 3 / Tauri）与 Civilization VI Lua 模组

---

## Tech Stack · 技术栈

- **Languages**：
  ![](https://img.shields.io/badge/Go-00ADD8?style=flat-square&logo=go&logoColor=fff)
  ![](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=fff)
  ![](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=000)
  ![](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=fff)
  ![](https://img.shields.io/badge/C%23-512BD4?style=flat-square&logo=dotnet&logoColor=fff)
  ![](https://img.shields.io/badge/C%20%26%20Rust%20(Patches)-4A5568?style=flat-square)
- **Systems & Runtime**：
  ![](https://img.shields.io/badge/Wails-DF0000?style=flat-square)
  ![](https://img.shields.io/badge/QEMU%20%2B%20WHPX-FF6600?style=flat-square&logo=qemu&logoColor=fff)
  ![](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=fff)
  ![](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=fff)
  ![](https://img.shields.io/badge/Windows%20API-0078D6?style=flat-square)
- **Frontend & Tooling**：
  ![](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
  ![](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=fff)
  ![](https://img.shields.io/badge/Electron-47848F?style=flat-square&logo=electron&logoColor=fff)
  ![](https://img.shields.io/badge/Git-F05032?style=flat-square&logo=git&logoColor=fff)
  ![](https://img.shields.io/badge/GitHub%20Actions-2088FF?style=flat-square&logo=githubactions&logoColor=fff)

---

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Nwflower/Nwflower/output/github-contribution-grid-snake-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/Nwflower/Nwflower/output/github-contribution-grid-snake.svg" />
    <img src="https://raw.githubusercontent.com/Nwflower/Nwflower/output/github-contribution-grid-snake.svg" alt="contribution snake" />
  </picture>
</p>
