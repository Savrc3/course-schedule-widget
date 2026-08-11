# 课表备忘录（Course Schedule Widget）

一个基于 Electron 的桌面课表备忘录挂件：悬浮球形态，点击展开课表面板，支持备忘录拖拽排序、详情编辑、开机自启动。

![License](https://img.shields.io/github/license/Savrc3/course-schedule-widget)

> 本项目为个人学习项目，内置课表为**示例数据**，请按下方说明替换为你自己的课表。

## 功能

- 悬浮球 / 课表面板两种形态，可拖动、可拉伸
- 课表：高亮今天、按周次切换、每 30 分钟自动检查是否进入新的一周
- 备忘录：添加、勾选完成、拖拽排序、删除
- 系统托盘：显示 / 隐藏、开机自启动开关、退出

## 运行

需要 Node.js 环境（项目基于 Electron）：

```bash
npm install
npm start
```

> 如果 `npm start` 下载 Electron 超时，可配置镜像后重装：
>
> ```bash
> ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ npm install
> ```

也可以直接下载 [Releases](https://github.com/Savrc3/course-schedule-widget/releases) 中的安装包，安装后开箱即用。

## 修改课表

用文本编辑器打开 `课表备忘录.html`，搜索 `defaultSchedule`，按格式修改：

```javascript
{ name: '课程名', weeks: r(1,16), room: '教室号' }
// r(1,16) = 第 1~16 周每周都有课
// weeks: [1,3,5] = 只在第 1、3、5 周有课
```

## 打包成安装程序

```bash
npm run build
```

生成的安装包位于 `dist/` 目录。

## 更新日志

- **v1.0.0**（2026-08-08）：首个正式版本，发布 Windows 安装包；内置示例课表，支持悬浮球/课表面板、备忘录拖拽排序、托盘自启动。

## 许可证

MIT
